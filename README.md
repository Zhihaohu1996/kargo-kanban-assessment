# Kargo Kanban Task Board Assessment

A Kanban-style task board built for the Software Development Internship assessment. The app allows anonymous guest users to create tasks, organize work across workflow columns, drag tasks between stages, search tasks, delete tasks, and persist task data using Supabase.

The project is inspired by modern productivity tools such as Asana, Linear, and Notion, with a focus on a clean interface, clear task organization, and practical workflow management.

## Live Demo

Live app URL: To be added after deployment.

## GitHub Repository

GitHub repository: https://github.com/Zhihaohu1996/kargo-kanban-assessment

## Features

- Anonymous guest sign-in with Supabase Auth
- Supabase-backed task persistence
- Row Level Security so each guest user can only access their own tasks
- Four workflow columns:
  - To Do
  - In Progress
  - In Review
  - Done
- Drag-and-drop task status updates
- Create tasks with title, description, and priority
- Search tasks by title, description, or priority
- Delete tasks from the board
- Board summary showing total, active, and completed tasks
- Loading and error states
- Responsive layout for desktop and smaller screens

## Tech Stack

- React
- Vite
- JavaScript
- Supabase Auth
- Supabase Postgres
- Supabase Row Level Security
- dnd-kit
- CSS

## Design Decisions

The application uses a four-column Kanban layout to make task progress easy to understand at a glance. Each task card includes priority information and a short description so users can quickly identify important work.

I used Supabase anonymous authentication to support guest accounts without requiring users to create an email/password account. Each task is tied to the authenticated guest user's `user_id`, and Row Level Security policies ensure users can only read and modify their own tasks.

For drag-and-drop interactions, I used `dnd-kit` because it is lightweight and works well with React. The board updates the task status when a task is dropped into a new column, and the updated status is saved to Supabase.

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/Zhihaohu1996/kargo-kanban-assessment.git
cd kargo-kanban-assessment
```

### 2. Install dependencies

```bash
npm install
```

### 3. Create environment variables

Create a `.env.local` file in the project root.

```env
VITE_SUPABASE_URL=supabase_project_url
VITE_SUPABASE_ANON_KEY=supabase_anon_public_key
```

Do not commit `.env.local` to GitHub.

### 4. Run the development server

```bash
npm run dev
```

Open the app locally:

```text
http://localhost:5173/
```

## Database Schema

The project uses a `tasks` table in Supabase.

```sql
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  status text not null default 'todo'
    check (status in ('todo', 'in_progress', 'in_review', 'done')),
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high')),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamp with time zone default now()
);
```

## Row Level Security Policies

Row Level Security is enabled so each anonymous authenticated user can only access their own tasks.

```sql
alter table public.tasks enable row level security;

create policy "Users can view their own tasks"
on public.tasks
for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can insert their own tasks"
on public.tasks
for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own tasks"
on public.tasks
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own tasks"
on public.tasks
for delete
to authenticated
using (auth.uid() = user_id);
```

## Advanced Features

In addition to the required Kanban board functionality, this project includes:

- Priority labels for tasks
- Search and filtering by title, description, or priority
- Task deletion
- Board summary statistics for total, active, and completed tasks
- Responsive layout improvements

## Tradeoffs

I chose to keep the application focused on the core Kanban workflow instead of adding too many complex features. This helped keep the project clear, stable, and easy to test within the assessment time limit.

The app currently uses direct Supabase client-side access instead of a custom backend API. This keeps the project lightweight and is appropriate for this assessment because Supabase Auth and RLS handle data access control.

## Future Improvements

With more time, I would add:

- Task comments
- Task activity history
- Due date indicators
- Team member assignment
- Custom labels and tag filtering
- Better mobile drag-and-drop optimization
- Unit and integration tests