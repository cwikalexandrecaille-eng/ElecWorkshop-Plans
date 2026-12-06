alter table public.cabinets add column label_settings jsonb;
alter table public.cabinets add constraint cabinets_label_settings_valid check (
  label_settings is null or (
    jsonb_typeof(label_settings) = 'object'
    and label_settings ?& array['title', 'detail', 'footer', 'style']
    and label_settings - array['title', 'detail', 'footer', 'style'] = '{}'::jsonb
    and jsonb_typeof(label_settings->'title') = 'string'
    and jsonb_typeof(label_settings->'detail') = 'string'
    and jsonb_typeof(label_settings->'footer') = 'string'
    and jsonb_typeof(label_settings->'style') = 'string'
    and char_length(btrim(label_settings->>'title')) between 1 and 60
    and char_length(label_settings->>'title') <= 60
    and char_length(label_settings->>'detail') <= 70
    and char_length(label_settings->>'footer') <= 48
    and label_settings->>'style' in ('graphite', 'bleu', 'clair')
  )
);
grant update (label_settings) on public.cabinets to authenticated;
