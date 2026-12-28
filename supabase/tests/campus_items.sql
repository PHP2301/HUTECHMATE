BEGIN;
INSERT INTO auth.users(id,email,raw_user_meta_data)
VALUES ('aaaa0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa','writer@example.test','{"display_name":"Writer"}'),
       ('aaaa0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa','reader@example.test','{"display_name":"Reader"}'),
       ('aaaa0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa','reviewer@example.test','{"display_name":"Reviewer"}');
UPDATE public.user_roles SET role='admin' WHERE user_id='aaaa0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaa0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
INSERT INTO public.campus_items(title,url,event_date,visibility) VALUES
  ('Test private','https://example.test/private',current_date + 2,'private'),
  ('Test review','https://example.test/review',current_date + 2,'pending'),
  ('Test reject','https://example.test/reject',current_date + 2,'pending');
DO $$
BEGIN
  UPDATE public.campus_items SET visibility='published' WHERE title='Test review';
  IF FOUND THEN RAISE EXCEPTION 'self approval'; END IF;
  BEGIN
    INSERT INTO public.campus_items(title,url,event_date,visibility)
    VALUES ('Test invalid','https://example.test/invalid',current_date+1,'published');
    RAISE EXCEPTION 'insert bypassed moderation';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
SET LOCAL request.jwt.claim.sub = 'aaaa0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
DO $$
BEGIN
  IF EXISTS(SELECT FROM public.campus_items WHERE title='Test private') THEN RAISE EXCEPTION 'private item visible to admin'; END IF;
  UPDATE public.campus_items SET visibility='published' WHERE title='Test review';
  IF NOT FOUND THEN RAISE EXCEPTION 'approval failed'; END IF;
  UPDATE public.campus_items SET visibility='rejected' WHERE title='Test reject';
  IF NOT FOUND THEN RAISE EXCEPTION 'rejection failed'; END IF;
END $$;
SET LOCAL request.jwt.claim.sub = 'aaaa0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.campus_items WHERE owner_id='aaaa0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> 1
    THEN RAISE EXCEPTION 'incorrect publication'; END IF;
  DELETE FROM public.campus_items WHERE title='Test review';
  IF FOUND THEN RAISE EXCEPTION 'deleting another member item'; END IF;
END $$;
ROLLBACK;
