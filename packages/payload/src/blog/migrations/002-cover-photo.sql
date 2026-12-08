ALTER TABLE payload.blog_posts ADD COLUMN cover_id integer REFERENCES payload.media(id) ON DELETE SET NULL;
ALTER TABLE payload._blog_posts_v ADD COLUMN version_cover_id integer REFERENCES payload.media(id) ON DELETE SET NULL;
