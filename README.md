# ElecWorkshop-Plans
Logiciel de gestion des schémas électriques par QR code


## Consultation client

Le bouton « Consulter » de la page QR ouvre le lecteur en lecture seule : renvois PDF intégrés et renvois texte reconnus, choix du folio et retour au folio précédent. Les annotations privées ne sont pas chargées. Le téléchargement du PDF original reste disponible.

## Bibliothèque de symboles

Accès administrateur/chef d’atelier : **Mon compte → Bibliothèque de symboles**, ou **Symboles → Gérer / Dessiner** dans l’éditeur PDF.

- Créer, modifier, dupliquer, retirer et restaurer un symbole.
- Saisir une catégorie existante ou nouvelle ; filtrer la bibliothèque par catégorie.
- Dessiner sur grille avec aimantation, traits, pointillés, rectangles, cercles, ellipses, dessin libre et texte réglable.
- Déplacer, dupliquer ou supprimer un tracé ; Annuler/Rétablir.
- Les symboles retirés sont conservés avec `active=false`. Les tracés déjà incorporés aux annotations PDF restent inchangés.
- Les changements de bibliothèque exigent une connexion. La bibliothèque téléchargée reste utilisable hors connexion et est actualisée à la prochaine ouverture en ligne, sans supprimer les corrections en attente.

La migration `symbol_library_access` accorde les droits de colonnes nécessaires à l’API ; les politiques RLS existantes réservent les écritures aux comptes actifs admin/chef. Aucun accès anonyme à la bibliothèque.
