-- Run this script in your Supabase SQL Editor to link Supabase Auth with your Prisma 'User' table

-- 0. [LOCAL DEV ONLY] Simulate Supabase Auth Schema locally
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY,
  email text,
  raw_user_meta_data jsonb
);

-- 1. Create a trigger function that inserts a new row into the public."User" table
--    every time a new user signs up via Supabase Auth.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  new_user_id TEXT := new.id;
  new_role public."Role" := COALESCE(new.raw_user_meta_data->>'role', 'INDEPENDENT_USER')::public."Role";
  w_name TEXT := new.raw_user_meta_data->>'workspaceName';
  w_id TEXT;
BEGIN
  -- 1. Create the base User record
  INSERT INTO public."User" (id, email, name, role, "createdAt", "updatedAt")
  VALUES (
    new_user_id, 
    new.email, 
    COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', new.email),
    new_role,
    NOW(),
    NOW()
  );

  -- 2. If they are a School Admin, auto-create their Institution Workspace
  IF new_role = 'SCHOOL_ADMIN' AND w_name IS NOT NULL THEN
     -- Insert realistic UUID and workspace 
     w_id := gen_random_uuid()::text;
     INSERT INTO public."Workspace" (id, name, "createdAt", "updatedAt")
     VALUES (w_id, w_name, NOW(), NOW());

     -- Make them the owner/admin of their new workspace
     INSERT INTO public."WorkspaceMember" (id, "userId", "workspaceId", role, "createdAt", "updatedAt")
     VALUES (gen_random_uuid()::text, new_user_id, w_id, 'ADMIN', NOW(), NOW());
  END IF;

  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Attach the trigger to the auth.users table
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 3. Enable RLS on the public."User" table (Optional but recommended)
-- ALTER TABLE public."User" ENABLE ROW LEVEL SECURITY;

-- 4. Create RLS Policies
-- Users can read their own data
-- CREATE POLICY "Users can view their own data" ON public."User"
--   FOR SELECT USING (auth.uid() = id);

-- Users can update their own data
-- CREATE POLICY "Users can update their own data" ON public."User"
--   FOR UPDATE USING (auth.uid() = id);
