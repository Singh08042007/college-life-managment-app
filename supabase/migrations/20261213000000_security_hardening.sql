-- Security Hardening Migration for Campus Nexus
-- Idempotent upgrade: search_path hardening, UPDATE WITH CHECK clauses,
-- authenticated-only community chat reads, updated_at triggers, and CHECK constraints.

-- 1. Harden trigger function search_path
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Ensure updated_at triggers exist on all mutable tables
DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_courses_updated_at ON public.courses;
CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_tasks_updated_at ON public.tasks;
CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_budget_categories_updated_at ON public.budget_categories;
CREATE TRIGGER update_budget_categories_updated_at BEFORE UPDATE ON public.budget_categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_budgets_updated_at ON public.budgets;
CREATE TRIGGER update_budgets_updated_at BEFORE UPDATE ON public.budgets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_expenses_updated_at ON public.expenses;
CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_study_sessions_updated_at ON public.study_sessions;
CREATE TRIGGER update_study_sessions_updated_at BEFORE UPDATE ON public.study_sessions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Harden RLS UPDATE policies with WITH CHECK and restrict community chat reads to authenticated users
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own courses" ON public.courses;
CREATE POLICY "Users can update own courses" ON public.courses FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own tasks" ON public.tasks;
CREATE POLICY "Users can update own tasks" ON public.tasks FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own budget categories" ON public.budget_categories;
CREATE POLICY "Users can update own budget categories" ON public.budget_categories FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own budgets" ON public.budgets;
CREATE POLICY "Users can update own budgets" ON public.budgets FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own expenses" ON public.expenses;
CREATE POLICY "Users can update own expenses" ON public.expenses FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own study sessions" ON public.study_sessions;
CREATE POLICY "Users can update own study sessions" ON public.study_sessions FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can view messages" ON public.community_messages;
DROP POLICY IF EXISTS "Authenticated users can view messages" ON public.community_messages;
CREATE POLICY "Authenticated users can view messages" ON public.community_messages FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

-- 4. Add defensive CHECK constraints idempotently
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_gpa_range') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_gpa_range CHECK (gpa IS NULL OR (gpa >= 0 AND gpa <= 10));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_phone_len') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_phone_len CHECK (phone IS NULL OR char_length(phone) <= 500);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_bio_len') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_bio_len CHECK (bio IS NULL OR char_length(bio) <= 4000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_avatar_len') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_avatar_len CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 400000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_credits_range') THEN
    ALTER TABLE public.courses ADD CONSTRAINT courses_credits_range CHECK (credits >= 0 AND credits <= 30);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_description_len') THEN
    ALTER TABLE public.courses ADD CONSTRAINT courses_description_len CHECK (description IS NULL OR char_length(description) <= 10000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_priority_valid') THEN
    ALTER TABLE public.tasks ADD CONSTRAINT tasks_priority_valid CHECK (priority IN ('Low', 'Medium', 'High'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_status_valid') THEN
    ALTER TABLE public.tasks ADD CONSTRAINT tasks_status_valid CHECK (status IN ('active', 'completed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_title_len') THEN
    ALTER TABLE public.tasks ADD CONSTRAINT tasks_title_len CHECK (char_length(title) >= 1 AND char_length(title) <= 2000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_description_len') THEN
    ALTER TABLE public.tasks ADD CONSTRAINT tasks_description_len CHECK (description IS NULL OR char_length(description) <= 10000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'budget_categories_name_len') THEN
    ALTER TABLE public.budget_categories ADD CONSTRAINT budget_categories_name_len CHECK (char_length(name) >= 1 AND char_length(name) <= 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'budget_categories_color_hex') THEN
    ALTER TABLE public.budget_categories ADD CONSTRAINT budget_categories_color_hex CHECK (color ~ '^#[0-9A-Fa-f]{6}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'budgets_amount_positive') THEN
    ALTER TABLE public.budgets ADD CONSTRAINT budgets_amount_positive CHECK (amount > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'budgets_period_valid') THEN
    ALTER TABLE public.budgets ADD CONSTRAINT budgets_period_valid CHECK (period IN ('weekly', 'monthly', 'yearly'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'budgets_date_order') THEN
    ALTER TABLE public.budgets ADD CONSTRAINT budgets_date_order CHECK (end_date >= start_date);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expenses_amount_positive') THEN
    ALTER TABLE public.expenses ADD CONSTRAINT expenses_amount_positive CHECK (amount > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expenses_description_len') THEN
    ALTER TABLE public.expenses ADD CONSTRAINT expenses_description_len CHECK (char_length(description) >= 1 AND char_length(description) <= 4000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_sessions_duration_range') THEN
    ALTER TABLE public.study_sessions ADD CONSTRAINT study_sessions_duration_range CHECK (duration_minutes >= 1 AND duration_minutes <= 1440);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_sessions_notes_len') THEN
    ALTER TABLE public.study_sessions ADD CONSTRAINT study_sessions_notes_len CHECK (notes IS NULL OR char_length(notes) <= 10000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'community_messages_len') THEN
    ALTER TABLE public.community_messages ADD CONSTRAINT community_messages_len CHECK (char_length(message) >= 1 AND char_length(message) <= 500);
  END IF;
END $$;
