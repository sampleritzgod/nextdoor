-- HomeCircle seed communities
INSERT INTO public.communities (
  name, slug, description, city, state, pincode, latitude, longitude,
  visibility, is_verified, invite_code
)
VALUES
  (
    'Koramangala 5th Block',
    'koramangala-5th-block',
    'Vibrant neighborhood in South Bengaluru',
    'Bengaluru', 'Karnataka', '560095', 12.9352, 77.6245,
    'public_discoverable', TRUE, 'KC560095'
  ),
  (
    'Powai Society',
    'powai-society',
    'Residential community near Powai Lake',
    'Mumbai', 'Maharashtra', '400076', 19.1176, 72.9060,
    'public_discoverable', TRUE, 'PW400076'
  ),
  (
    'GK-1 Community',
    'gk-1-community',
    'Greater Kailash Part 1 neighborhood',
    'New Delhi', 'Delhi', '110048', 28.5494, 77.2334,
    'private', FALSE, 'GK110048'
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.community_settings (community_id)
SELECT id FROM public.communities
ON CONFLICT (community_id) DO NOTHING;
