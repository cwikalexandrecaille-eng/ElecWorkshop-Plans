(() => {
  "use strict";
  const prefix = "EW_DRAW_V1:",
    databaseName = "elecworkshop-offline-v1",
    ownerKey = "ew-offline-owner";
  let options,
    opening,
    syncing = false;
  function user() {
    return options.getUser();
  }
  function allowed() {
    return options.personal() && !!user();
  }
  function key(id) {
    if (!user()) throw Error("Reconnecte-toi pour retrouver tes schémas.");
    return user().id + ":" + id;
  }
  function database() {
    if (!opening)
      opening = new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          db.createObjectStore("documents", { keyPath: "key" });
          db.createObjectStore("identities", { keyPath: "id" });
        };
        request.onsuccess = () => {
          request.result.onversionchange = () => {
            request.result.close();
            opening = null;
          };
          resolve(request.result);
        };
        request.onerror = () => {
          opening = null;
          reject(Error("Le stockage local est indisponible."));
        };
      });
    return opening;
  }
  async function read(store, id) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const request = db.transaction(store).objectStore(store).get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function change(store, id, update) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite"),
        table = tx.objectStore(store),
        request = table.get(id);
      let result;
      request.onsuccess = () => {
        try {
          result = update(request.result);
          if (result === undefined) table.delete(id);
          else table.put(result);
        } catch (err) {
          reject(err);
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () =>
        reject(tx.error || Error("Enregistrement local impossible."));
      tx.onabort = () =>
        reject(tx.error || Error("Enregistrement local interrompu."));
    });
  }
  async function documents() {
    const owner = user()?.id;
    if (!owner) return [];
    const db = await database();
    const all = await new Promise((resolve, reject) => {
      const request = db
        .transaction("documents")
        .objectStore("documents")
        .getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return all.filter((record) => record.owner === owner && (!options.canAccessDocument || options.canAccessDocument(record.document)));
  }
  function group(rows, owner, page, visibility) {
    return rows.filter(
      (row) =>
        row.author_id === owner &&
        row.page === page &&
        row.visibility === visibility &&
        row.content.startsWith(prefix),
    );
  }
  function baseline(rows, owner, page, visibility) {
    return group(rows, owner, page, visibility)
      .map(({ id, content }) => ({ id, content }))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  function overlay(record) {
    let rows = record.rows.slice();
    for (const op of record.pending) {
      rows = rows.filter(
        (row) =>
          !(
            row.author_id === record.owner &&
            row.page === op.page &&
            row.visibility === op.visibility &&
            row.content.startsWith(prefix)
          ),
      );
      rows.push({
        id: "local:" + op.id,
        document_id: record.document.id,
        author_id: record.owner,
        page: op.page,
        visibility: op.visibility,
        content: op.content,
        status: "open",
      });
    }
    return rows;
  }
  function same(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  async function rpc(name, args) {
    if (!navigator.onLine)
      throw Error(
        "Hors connexion. Les corrections restent enregistrées sur cet appareil.",
      );
    const controller = new AbortController();
    let timer;
    try {
      const response = await Promise.race([
        options.client.rpc(name, args).abortSignal(controller.signal),
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            reject(
              Error(
                "Le serveur ne répond pas. Les corrections restent sur cet appareil.",
              ),
            );
            controller.abort();
          }, 12000);
        }),
      ]);
      if (response.error) throw response.error;
      return response.data;
    } finally {
      clearTimeout(timer);
    }
  }
  function notify() {
    window.dispatchEvent(new CustomEvent("ew-offline-change"));
  }
  async function remember(profile) {
    if (!options.personal() || !user()) return;
    await change("identities", user().id, () => ({
      id: user().id,
      profile,
      savedAt: Date.now(),
    }));
    localStorage.setItem(ownerKey, user().id);
  }
  async function resume() {
    if (localStorage.getItem("ew-personal-device") !== "true") return null;
    const id = localStorage.getItem(ownerKey);
    if (!id) return null;
    const saved = await read("identities", id);
    if (!saved?.profile?.active) return null;
    return saved;
  }
  function logout() {
    localStorage.removeItem(ownerKey);
  }
  async function offlineShell() {
    if (!("serviceWorker" in navigator) || !("caches" in window))
      throw Error("Ce navigateur ne permet pas le mode hors connexion.");
    const deadline = Date.now() + 20000;
    const cacheName = "ew-shell-offline-__EW_BUILD__";
    const root = new URL("./", location.href);
    const required = ["index.html", "offline.js", "pdf.min.js", "pdf.worker.min.js"];
    while (Date.now() < deadline) {
      if (navigator.serviceWorker.controller && await caches.has(cacheName)) {
        const cache = await caches.open(cacheName);
        if ((await Promise.all(required.map(asset =>
          cache.match(new URL(asset, root), { ignoreSearch: true })
        ))).every(Boolean)) return;
      }
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    throw Error("Le téléchargement de l’application a échoué. Vérifie ta connexion et réessaie.");
  }
  function matchesDownload(record, document, owner) {
    return record?.owner === owner && record.blob?.size > 0 &&
      record.document?.id === document.id &&
      record.document.revision === document.revision &&
      record.document.storage_path === document.storage_path;
  }
  async function downloaded(documents) {
    const owner = user()?.id;
    const ids = new Set();
    if (!allowed() || !documents.length) return ids;
    const db = await database();
    const table = db.transaction("documents").objectStore("documents");
    await Promise.all(documents.map(document => new Promise((resolve, reject) => {
      const request = table.get(owner + ":" + document.id);
      request.onsuccess = () => {
        if (matchesDownload(request.result, document, owner)) ids.add(document.id);
        resolve();
      };
      request.onerror = () => reject(request.error);
    })));
    return allowed() && user()?.id === owner ? ids : new Set();
  }
  async function prepare(document, progress = () => {}) {
    if (!allowed())
      throw Error(
        "Choisis un appareil personnel pour télécharger tes schémas.",
      );
    const owner = user().id;
    const documentKey = key(document.id);
    const existing = await read("documents", documentKey);
    if (matchesDownload(existing, document, owner)) return existing;
    if (existing?.pending.length)
      throw Error(
        "Synchronise les corrections en attente avant de télécharger à nouveau ce schéma.",
      );
    progress("Préparation du mode hors connexion…");
    await offlineShell();
    const snapshot = await rpc("offline_snapshot", { p_document: document.id });
    const latest = await read("documents", documentKey);
    if (matchesDownload(latest, snapshot.document, owner)) return latest;
    progress("Téléchargement du PDF…");
    const response = await fetch(await options.docUrl(snapshot.document), {
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) throw Error("Le PDF n’a pas pu être téléchargé.");
    const blob = await response.blob();
    if (!blob.size) throw Error("Le PDF téléchargé est vide.");
    progress("Enregistrement sur cet appareil…");
    const catalog = await fetchCatalog();
    const record = await change("documents", documentKey, (current) => {
      if (!allowed() || user()?.id !== owner)
        throw Error("Reconnecte-toi pour télécharger ce schéma.");
      if (matchesDownload(current, snapshot.document, owner)) return current;
      if (current?.pending.length)
        throw Error(
          "Des corrections viennent d’être enregistrées. Synchronise-les avant de remplacer le téléchargement.",
        );
      return {
        key: documentKey,
        owner,
        document: snapshot.document,
        blob,
        rows: snapshot.rows,
        acceptedRevision: snapshot.current?.id || null,
        pending: [],
        catalog: catalog || existing?.catalog || [],
        downloadedAt: Date.now(),
        issue: null,
      };
    });
    navigator.storage?.persist?.().catch(() => {});
    notify();
    return record;
  }
  async function fetchCatalog() {
    try {
      const result = await options.client.from("electrical_symbols")
        .select("id,slug,name,category,paths,active").abortSignal(AbortSignal.timeout(5000));
      if (!result.error) return result.data || [];
    } catch (_) { /* The integrated library remains available. */ }
  }
  function editorActions(document, readOnly) {
    return {
      isActiveAnnotation: options.isActiveAnnotation,
      onAnnotation: !readOnly && options.canAnnotate() && options.annotate
        ? (page, max) => options.annotate(document, page, max) : undefined,
    };
  }
  async function onlineEditor(
    document,
    afterClose,
    { readOnly = false, initialPage = 1, initialVisibility = "shared", startAtOriginal = false, downloadOriginal = false } = {},
  ) {
    const viewerOptions = { startAtOriginal, downloadOriginal };
    let cached;
    try {
      cached = await read("documents", key(document.id));
    } catch (err) {
      console.error("Stockage local indisponible", err);
    }
    if (cached?.blob) {
      await open(document, readOnly, undefined, afterClose, initialPage, initialVisibility, viewerOptions);
      return;
    }
    const snapshot = await rpc("offline_snapshot", { p_document: document.id });
    let revision = snapshot.current?.id || null;
    await window.EW_PDF_EDITOR.open({
      ...editorActions(document, readOnly),
      ...viewerOptions,
      sb: options.client,
      document: snapshot.document,
      user: user(),
      docUrl: options.docUrl,
      annotationRows: snapshot.rows,
      initialPage,
      initialVisibility,
      readOnly: readOnly || !options.canAnnotate(),
      showFolioTools: options.showFolioTools?.(),
      manageSymbols: options.canManageSymbols?.() ? options.manageSymbols : undefined,
      onClose: afterClose,
      saveAnnotations: async (page, visibility, content, rows) => {
        let base = baseline(rows, user().id, page, visibility);
        for (;;) {
          const result = await rpc("sync_offline_annotation", {
            p_operation: crypto.randomUUID(),
            p_document: document.id,
            p_page: page,
            p_visibility: visibility,
            p_content: content,
            p_base: base,
            p_revision: revision,
          });
          if (result.status === "synced")
            return { rows: result.rows, message: "Corrections synchronisées." };
          if (result.status === "revision") {
            if (
              !confirm(
                "La révision officielle a changé. Conserver ces corrections sur la révision " +
                  document.revision +
                  " ?",
              )
            )
              throw Error(
                "Enregistrement suspendu. Les corrections sont encore ouvertes dans l’éditeur.",
              );
            revision = result.current?.id || null;
          } else {
            if (
              !confirm(
                "Cette page a aussi été modifiée ailleurs. Remplacer ses corrections par celles affichées dans cet éditeur ?",
              )
            )
              throw Error(
                "Enregistrement suspendu. Les corrections sont encore ouvertes dans l’éditeur.",
              );
            base = baseline(result.rows, user().id, page, visibility);
          }
        }
      },
    });
  }
  async function clearPageAnnotations(document, page, expected) {
    const owner = user()?.id;
    if (!owner || !options.canAnnotate() || !options.canAccessDocument(document))
      throw Error("Ce compte ne peut pas supprimer de corrections sur ce schéma.");
    if (!navigator.onLine)
      throw Error("Reconnecte-toi pour supprimer les modifications de cette page.");
    const cacheKey = key(document.id);
    let cached;
    try {
      cached = await read("documents", cacheKey);
    } catch (error) {
      if (allowed()) throw error;
    }
    if (cached?.pending.some(op => op.page === page))
      throw Error("Des corrections de cette page sont en attente. Synchronise-les avant de supprimer.");
    if (user()?.id !== owner)
      throw Error("Reconnecte-toi pour supprimer les corrections.");
    const ids = await rpc("clear_own_page_annotations", {
      p_document: document.id,
      p_page: page,
      p_expected: expected,
    });
    const removed = new Set(ids);
    if (cached) {
      try {
        await change("documents", cacheKey, current => current?.owner === owner
          ? { ...current, rows: current.rows.filter(row => !removed.has(row.id)) }
          : current);
      } catch (error) {
        console.error("Actualisation de la copie hors connexion indisponible.", error);
      }
    }
    notify();
    return removed;
  }
  async function getRecord(document) {
    const record = await read("documents", key(document.id));
    if (record && options.canAccessDocument && !options.canAccessDocument(record.document)) throw Error("Ce schéma ne fait pas partie de tes chantiers autorisés.");
    if (!record)
      throw Error(
        "Ce schéma doit être téléchargé avant de partir hors connexion.",
      );
    return record;
  }
  async function syncOne(id) {
    if (!allowed() || !navigator.onLine) return;
    const recordKey = key(id),
      owner = user().id;
    for (;;) {
      const record = await read("documents", recordKey);
      if (
        !record?.pending.length ||
        record.issue?.type === "revision" ||
        record.issue?.type === "conflict"
      )
        return;
      const op = record.pending[0];
      let result;
      try {
        result = await rpc("sync_offline_annotation", {
          p_operation: op.id,
          p_document: id,
          p_page: op.page,
          p_visibility: op.visibility,
          p_content: op.content,
          p_base: op.base,
          p_revision: op.revision,
        });
      } catch (err) {
        await change("documents", recordKey, (current) => ({
          ...current,
          issue: {
            type: "error",
            message: err.message || "Synchronisation indisponible.",
          },
        }));
        notify();
        return;
      }
      if (user()?.id !== owner) return;
      await change("documents", recordKey, (current) => {
        if (!current) return current;
        if (result.status !== "synced") {
          return {
            ...current,
            issue:
              result.status === "revision"
                ? { type: "revision", current: result.current }
                : {
                    type: "conflict",
                    rows: result.rows,
                    page: op.page,
                    visibility: op.visibility,
                  },
          };
        }
        const pending = current.pending
          .filter((item) => item.id !== op.id)
          .map((item) => {
            if (
              item.page === op.page &&
              item.visibility === op.visibility &&
              same(item.base, op.base)
            ) {
              return {
                ...item,
                id: crypto.randomUUID(),
                base: baseline(result.rows, owner, item.page, item.visibility),
              };
            }
            return item;
          });
        return {
          ...current,
          rows: result.rows,
          pending,
          issue: null,
          refreshError: null,
        };
      });
      notify();
      if (result.status !== "synced") return;
    }
  }
  async function synchronized(id) {
    const name = "ew-offline-" + key(id);
    if (navigator.locks)
      return navigator.locks.request(name, () => syncOne(id));
    return syncOne(id);
  }
  function editorState(record) {
    const message = record.issue
      ? "Enregistré sur cet appareil · Synchronisation suspendue. Consulte Hors connexion."
      : record.pending.length
        ? "Enregistré sur cet appareil · Synchronisation en attente."
        : record.refreshError
          ? "Copie enregistrée sur cet appareil · Vérification en ligne indisponible."
          : "Corrections synchronisées.";
    return { rows: overlay(record), message };
  }
  async function save(document, page, visibility, content, initialRows) {
    if(options.canAccessDocument && !options.canAccessDocument(document)) throw Error("Ce schéma ne fait pas partie de tes chantiers autorisés.");
    const owner = user().id,
      recordKey = key(document.id);
    await change("documents", recordKey, (current) => {
      if (!current)
        throw Error("Télécharge ce schéma avant de travailler hors connexion.");
      const previous = current.pending.find(
        (item) => item.page === page && item.visibility === visibility,
      );
      const op = {
        id: crypto.randomUUID(),
        page,
        visibility,
        content,
        base: previous?.base || baseline(initialRows, owner, page, visibility),
        revision: previous?.revision ?? current.acceptedRevision,
      };
      // Prefer the confirmed response of an earlier save if this editor still holds its local placeholder.
      if (
        !previous &&
        group(initialRows, owner, page, visibility).some((row) =>
          row.id.startsWith("local:"),
        )
      ) {
        op.base = baseline(current.rows, owner, page, visibility);
      }
      return {
        ...current,
        pending: [
          ...current.pending.filter(
            (item) => item.page !== page || item.visibility !== visibility,
          ),
          op,
        ],
        issue: current.issue?.type === "error" ? null : current.issue,
      };
    });
    notify();
    synchronized(document.id).catch(console.error);
    const saved = await read("documents", recordKey);
    return editorState(saved);
  }
  async function syncAll() {
    if (syncing || !allowed() || !navigator.onLine) return;
    syncing = true;
    try {
      const identity = await Promise.race([
        options.client.auth.getUser(),
        new Promise(resolve => setTimeout(() => resolve({error: true}), 8000)),
      ]);
      if (identity.error || identity.data.user?.id !== user()?.id) return;
      for (const record of await documents()) {
        if (record.pending.length) await synchronized(record.document.id);
      }
    } finally {
      syncing = false;
      notify();
    }
  }
  async function refresh(document) {
    const record = await getRecord(document);
    const owner = user()?.id;
    if (
      navigator.onLine &&
      !record.pending.length &&
      record.issue?.type !== "conflict"
    ) {
      try {
        const fresh = await rpc("offline_snapshot", {
          p_document: document.id,
        });
        await change("documents", record.key, (current) => {
          if (
            !current ||
            user()?.id !== owner ||
            current.pending.length ||
            !same(current.rows, record.rows) ||
            current.acceptedRevision !== record.acceptedRevision ||
            current.issue?.type === "conflict"
          )
            return current;
          return {
            ...current,
            rows: fresh.rows,
            refreshError: null,
            issue:
              (fresh.current?.id || null) !== current.acceptedRevision
                ? { type: "revision", current: fresh.current }
                : null,
          };
        });
      } catch (err) {
        await change("documents", record.key, (current) => {
          if (!current || user()?.id !== owner) return current;
          return {
            ...current,
            refreshError: err.message || "Vérification en ligne indisponible.",
          };
        });
      }
      notify();
    }
  }
  async function open(
    document,
    readOnly = false,
    viewRows,
    afterClose,
    initialPage = 1,
    initialVisibility = "shared",
    viewerOptions = {},
  ) {
    const latest = await getRecord(document);
    if (latest.issue?.type === "revision" && !viewRows) {
      const label = latest.issue.current
        ? "La révision " +
          latest.issue.current.revision +
          " est désormais officielle."
        : "La révision officielle a changé.";
      if (
        !confirm(
          label +
            " Tu consultes la révision " +
            document.revision +
            ". Continuer sur cette révision ?",
        )
      )
        return;
    }
    let catalog = latest.catalog;
    const owner = user()?.id;
    const keepCatalog = async (rows) => {
      if (!rows || user()?.id !== owner) return;
      catalog = rows;
      await change("documents", latest.key, current =>
        current && current.owner === owner ? { ...current, catalog: rows } : current);
    };
    if (user()?.id !== owner) throw Error("Reconnecte-toi pour ouvrir ce schéma.");
    await window.EW_PDF_EDITOR.open({
      ...editorActions(document, readOnly),
      ...viewerOptions,
      sb: options.client,
      document: latest.document,
      user: user(),
      docUrl: options.docUrl,
      pdfData: await latest.blob.arrayBuffer(),
      annotationRows: viewRows || overlay(latest),
      initialPage,
      initialVisibility,
      catalogRows: catalog || [],
      refreshCatalog: navigator.onLine ? async () => {
        const rows = await fetchCatalog();
        if (rows) await keepCatalog(rows);
        return rows;
      } : undefined,
      refreshAnnotations:
        !readOnly && !viewRows
          ? async () => editorState(await getRecord(document))
          : undefined,
      readOnly: readOnly || !options.canAnnotate(),
      showFolioTools: options.showFolioTools?.(),
      manageSymbols: options.canManageSymbols?.() ? async () => {
        const rows = await options.manageSymbols();
        await keepCatalog(rows);
        return rows;
      } : undefined,
      saveAnnotations: (page, visibility, content, rows) =>
        save(document, page, visibility, content, rows),
      onClose: () => {
        syncAll().catch(console.error);
        notify();
        afterClose?.();
      },
    });
    notify();
    if (!viewRows) {
      refresh(document).catch(console.error);
      if (latest.pending.length) synchronized(document.id).catch(console.error);
    }
  }
  async function remove(record) {
    if (record.pending.length)
      throw Error(
        "Synchronise tes corrections avant de retirer ce téléchargement.",
      );
    await change("documents", record.key, (current) => {
      if (current?.pending.length)
        throw Error("Des corrections restent à synchroniser.");
      return undefined;
    });
    notify();
  }
  async function resolveRevision(record) {
    const label = record.issue.current
      ? "la nouvelle révision " + record.issue.current.revision
      : "la nouvelle situation du schéma";
    if (
      !confirm(
        "Tu as vérifié " +
          label +
          " ? Conserver tes corrections sur la révision " +
          record.document.revision +
          " et les synchroniser ?",
      )
    )
      return;
    const revision = record.issue.current?.id || null;
    await change("documents", record.key, (current) => ({
      ...current,
      acceptedRevision: revision,
      pending: current.pending.map((op) => ({
        ...op,
        id: crypto.randomUUID(),
        revision,
      })),
      issue: null,
    }));
    await synchronized(record.document.id);
    notify();
  }
  async function resolveConflict(record, keepLocal) {
    const issue = record.issue;
    if (
      !confirm(
        keepLocal
          ? "Remplacer les corrections enregistrées de cette page par tes corrections locales ?"
          : "Utiliser la version enregistrée et abandonner tes corrections locales de cette page ?",
      )
    )
      return;
    await change("documents", record.key, (current) => {
      const pending = current.pending.filter(
        (op) => op.page !== issue.page || op.visibility !== issue.visibility,
      );
      const local = current.pending.find(
        (op) => op.page === issue.page && op.visibility === issue.visibility,
      );
      if (keepLocal && local)
        pending.push({
          ...local,
          id: crypto.randomUUID(),
          base: baseline(
            issue.rows,
            current.owner,
            local.page,
            local.visibility,
          ),
        });
      return { ...current, rows: issue.rows, pending, issue: null };
    });
    await synchronized(record.document.id);
    notify();
  }
  function button(label, action) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "secondary";
    element.textContent = label;
    element.onclick = async () => {
      element.disabled = true;
      try {
        await action();
      } catch (err) {
        options.report(err);
      } finally {
        element.disabled = false;
      }
    };
    return element;
  }
  async function render(container) {
    const identity = user();
    if (!identity) return;
    const records = await documents();
    if (user()?.id !== identity.id || !container.isConnected) return;
    container.replaceChildren();
    const title = document.createElement("h2");
    title.textContent = "Hors connexion";
    const status = document.createElement("p");
    status.textContent = navigator.onLine
      ? "Schémas enregistrés sur cet appareil."
      : "Hors connexion · Tes corrections seront synchronisées au retour du réseau.";
    const list = document.createElement("section");
    list.dataset.offlineList = "true";
    list.className = "card";
    container.append(title, status, button("Synchroniser", syncAll), list);
    if (navigator.onLine) container.append(button("Retour à mon compte", options.back));
    if (location.search && navigator.onLine) container.append(button("Ouvrir le lien", () => location.reload()));
    container.append(button("Déconnexion", options.signOut));
    if (!records.length) {
      const empty = document.createElement("p");
      empty.textContent =
        "Ouvre un schéma avec Internet, puis touche « Télécharger hors connexion ».";
      list.append(empty);
    }
    for (const record of records) {
      const card = document.createElement("div");
      card.className = "item";
      const name = document.createElement("strong");
      name.textContent =
        record.document.filename + " · Rév. " + record.document.revision;
      const state = document.createElement("p");
      state.textContent = record.pending.length
        ? record.pending.length + " page(s) à synchroniser"
        : "Disponible hors connexion";
      const actions = document.createElement("div");
      actions.className = "toolbar";
      actions.append(
        button("Ouvrir", () => open(record.document)),
        button("Retirer le téléchargement", () => remove(record)),
      );
      card.append(name, state, actions);
      if (record.refreshError) {
        const warning = document.createElement("p");
        warning.className = "warning";
        warning.textContent =
          "Copie locale disponible. Vérification en ligne : " +
          record.refreshError;
        card.append(warning);
      }
      if (record.issue) {
        const warning = document.createElement("p");
        warning.className = "warning";
        if (record.issue.type === "revision") {
          const revision = record.issue.current;
          warning.textContent = revision
            ? "Une nouvelle révision " +
              revision.revision +
              " est disponible. Tes corrections concernent la révision " +
              record.document.revision +
              "."
            : "La révision officielle a changé.";
          actions.append(
            button("Conserver sur la rév. " + record.document.revision, () =>
              resolveRevision(record),
            ),
          );
          if (revision)
            actions.append(
              button("Voir la nouvelle révision", () =>
                options.openOnline(revision.id),
              ),
            );
        } else if (record.issue.type === "conflict") {
          warning.textContent =
            "La page " +
            record.issue.page +
            " a aussi été modifiée ailleurs. Compare les corrections avant de choisir.";
          actions.append(
            button("Voir mes corrections", () =>
              open(record.document, true, overlay(record)),
            ),
            button("Voir la version enregistrée", () =>
              open(record.document, true, record.issue.rows),
            ),
            button("Garder mes corrections", () =>
              resolveConflict(record, true),
            ),
            button("Garder la version enregistrée", () =>
              resolveConflict(record, false),
            ),
          );
        } else warning.textContent = record.issue.message;
        card.append(warning);
      }
      list.append(card);
    }
  }
  window.EW_OFFLINE = {
    init(config) {
      options = config;
      window.addEventListener("online", () => syncAll().catch(console.error));
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) syncAll().catch(console.error);
      });
      setInterval(() => syncAll().catch(console.error), 30000);
    },
    remember,
    resume,
    logout,
    prepare,
    downloaded,
    open,
    onlineEditor,
    clearPageAnnotations,
    render,
    save,
    syncAll,
    documents,
    allowed,
    overlay,
  };
})();
