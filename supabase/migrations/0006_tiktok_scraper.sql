-- Adds the TikTok Ads Library scraper. It is the cheapest one, so "from $0.50" becomes "from $0.39".
-- Run in the Supabase SQL editor after 0005_ad_scrapers.sql.
-- Safe to run again. Text you have already changed in the CMS is left as it is.
begin;

insert into public.scrapers (slug, status, sort, no, cat, cat_name, name, short_name, calc_label, compare_label, short, price, unit, icon_url, apify_url, intro, facts, field_groups, inputs, uses, card_fields, card_uses, run_input, faq, related, guide_group, calc_tip, demo, seo_title, seo_description) values ('tiktok-ads-library-scraper', 'published', 7, '07', 'social', 'Social and video', 'TikTok Ads Library Scraper', 'TikTok Ads Library Scraper', 'TikTok Ads', 'TikTok Ads', 'Ad text, audience size, dates and video links from the TikTok Ads Library.', 0.39, 'ads', '/assets/icons/tiktok-ads-library-scraper.webp', '', 'Search the TikTok Ads Library by advertiser name or keyword, pick a date range, and get each ad''s advertiser, text, first and last shown dates, audience size and video and image links. The library covers ads shown in Europe. No TikTok account needed.', '[{"label":"Price","value":"$0.39 / 1,000 ads"},{"label":"Target countries","value":"34 in Europe"},{"label":"Modes","value":"Search or one ad"},{"label":"Account","value":"Not needed"}]'::jsonb, '[{"group":"Ad","fields":"AD ID, Ad Title, Ad Detail URL"},{"group":"Advertiser","fields":"Advertiser Name, Ad Sponsor"},{"group":"Dates","fields":"Ad Dates"},{"group":"Audience","fields":"Ad Audience, Ad Reach"},{"group":"Media","fields":"Video 1, Image 1, AD Preview, Ad Media"},{"group":"Targeting (details mode)","fields":"Ad Targeting, Ad Target Audience Size"}]'::jsonb, '[{"option":"target","description":"Advertiser name or keyword."},{"option":"region","description":"An ad target country, or all (default)."},{"option":"start_date, end_date","description":"Publication date range. Default is this year."},{"option":"status","description":"active (default), inactive or all."},{"option":"ad_type, age, gender, reach","description":"Narrow by format and audience."},{"option":"limit","description":"Maximum ads. Default 70."},{"option":"mode, ad_id","description":"Full details of one ad."}]'::jsonb, '[{"title":"Competitor research","text":"See what a brand is advertising, since when and in which format."},{"title":"Creative inspiration","text":"Collect video and image ads from your industry."},{"title":"Ad monitoring","text":"Schedule runs to catch new ads for a brand or keyword."},{"title":"Trend analysis","text":"Compare formats and activity across countries and dates."}]'::jsonb, '["Advertiser Name","Ad Title","Ad Dates","Ad Audience","Video 1","Image 1"]'::jsonb, '[{"title":"Creative inspiration","text":"Collect video ads from your industry."},{"title":"Ad monitoring","text":"Catch a brand''s new ads on a schedule."}]'::jsonb, '{
    "target": "nike",
    "region": "DE",
    "limit": 70,
}', '[{"q":"Which countries are covered?","a":"TikTok''s library lists ads shown in Europe. You can search all of them or one of 34 target countries."},{"q":"Do the video links stay valid?","a":"No. TikTok signs them and they expire, so download the files soon after the run."}]'::jsonb, '["facebook-ads-library-scraper","linkedin-ad-scraper","youtube-comments-scraper"]'::jsonb, '', 'Pulling 1,000 competitor ads costs about $0.39.', '{"input":[{"key":"target","value":"\"running shoes\""},{"key":"region","value":"\"DE\""},{"key":"status","value":"\"active\""},{"key":"limit","value":"70"}],"log":[{"line":"Opening the TikTok Ads Library","count":0},{"line":"Searching \"running shoes\" in DE","count":0},{"line":"This month · 28 ads","count":28},{"line":"Last month · 52 ads","count":52},{"line":"Earlier · 70 ads","count":70},{"line":"Saved 70 ads","count":70}],"cols":["Advertiser Name","Ad Title","FirstShown","LastShown","Ad Audience"],"sel":4,"wrap":1,"rows":[["Stride Lab GmbH","Lighter on every kilometre","2026-11-04","2026-12-01","10K-100K"],["Northpeak Running","Wet trail? Keep going.","2026-11-12","2026-12-02","100K-200K"],["Pace & Co","Free returns on your first pair","2026-11-18","2026-12-01","1K-10K"],["Kite Athletics","Winter drop is live","2026-11-25","2026-12-02","10K-100K"],["Loop Footwear","Find your fit in two minutes","2026-10-29","2026-11-30","0-1K"]],"result":"70 ads with their text, shown dates and audience size."}'::jsonb, '', '') on conflict (slug) do nothing;

update public.scrapers set related = '["linkedin-ad-scraper", "tiktok-ads-library-scraper", "youtube-comments-scraper"]'::jsonb
  where slug = 'facebook-ads-library-scraper' and related = '["linkedin-ad-scraper", "youtube-comments-scraper", "google-maps-scraper"]'::jsonb;
update public.scrapers set related = '["facebook-ads-library-scraper", "tiktok-ads-library-scraper", "google-maps-scraper"]'::jsonb
  where slug = 'linkedin-ad-scraper' and related = '["facebook-ads-library-scraper", "google-maps-scraper", "youtube-comments-scraper"]'::jsonb;

update public.pages set sections = replace(replace(replace(replace(sections::text,
    'the Facebook and LinkedIn ad libraries,',
    'the Facebook, LinkedIn and TikTok ad libraries,'),
    'from *$0.50* per',
    'from *$0.39* per'),
    'start at $0.50 per',
    'start at $0.39 per'),
    '"price": "from $0.50"',
    '"price": "from $0.39"')::jsonb
  where path in ('/', '/about', '/custom');

update public.settings set data = jsonb_set(data, '{footer_note}', to_jsonb(replace(data->>'footer_note',
    'Google Maps, Facebook and LinkedIn are trademarks',
    'Google Maps, Facebook, LinkedIn and TikTok are trademarks')))
  where id = 1 and data->>'footer_note' is not null;

commit;
