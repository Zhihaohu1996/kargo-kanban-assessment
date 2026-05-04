import { useEffect, useMemo, useState } from "react";
import { DndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { supabase } from "./lib/supabase";
import "./App.css";

const COLUMNS = [
  { id: "todo", title: "To Do", subtitle: "Ideas and planned work" },
  { id: "in_progress", title: "In Progress", subtitle: "Currently being worked on" },
  { id: "in_review", title: "In Review", subtitle: "Ready for review" },
  { id: "done", title: "Done", subtitle: "Completed tasks" },
];

function Column({ column, tasks, onDelete }) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
  });

  return (
    <section ref={setNodeRef} className={`column ${isOver ? "column-over" : ""}`}>
      <div className="column-header">
        <div>
          <h2>{column.title}</h2>
          <p>{column.subtitle}</p>
        </div>
        <span className="task-count">{tasks.length}</span>
      </div>

      <div className="task-list">
        {tasks.length === 0 ? (
          <div className="empty-state">Drop tasks here</div>
        ) : (
          tasks.map((task) => (
            <TaskCard key={task.id} task={task} onDelete={onDelete} />
          ))
        )}
      </div>
    </section>
  );
}

function TaskCard({ task, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.55 : 1,
  };

  return (
    <article ref={setNodeRef} style={style} className="task-card" {...listeners} {...attributes}>
      <div className="task-top">
        <span className={`priority priority-${task.priority || "normal"}`}>
          {task.priority || "normal"}
        </span>

        <button
          className="delete-task"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onDelete(task.id);
          }}
          aria-label="Delete task"
          title="Delete task"
        >
          ×
        </button>
      </div>

      <h3>{task.title}</h3>

      {task.description && <p className="task-description">{task.description}</p>}

      <div className="task-footer">
        <span>Created task</span>
      </div>
    </article>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("normal");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function initializeApp() {
      setLoading(true);
      setErrorMessage("");

      const { data: sessionData } = await supabase.auth.getSession();
      let currentUser = sessionData.session?.user;

      if (!currentUser) {
        const { data, error } = await supabase.auth.signInAnonymously();

        if (error) {
          setErrorMessage("Failed to create guest session: " + error.message);
          setLoading(false);
          return;
        }

        currentUser = data.user;
      }

      setUser(currentUser);
      await loadTasks(currentUser.id);
      setLoading(false);
    }

    initializeApp();
  }, []);

  async function loadTasks(userId) {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (error) {
      setErrorMessage("Failed to load tasks: " + error.message);
      return;
    }

    setTasks(data || []);
  }

  async function handleCreateTask(event) {
    event.preventDefault();

    if (!title.trim()) {
      setErrorMessage("Task title is required.");
      return;
    }

    if (!user) {
      setErrorMessage("Guest user is not ready yet.");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    const newTask = {
      title: title.trim(),
      description: description.trim() || null,
      priority,
      status: "todo",
      user_id: user.id,
    };

    const { data, error } = await supabase
      .from("tasks")
      .insert(newTask)
      .select()
      .single();

    if (error) {
      setErrorMessage("Failed to create task: " + error.message);
      setSaving(false);
      return;
    }

    setTasks((previousTasks) => [...previousTasks, data]);
    setTitle("");
    setDescription("");
    setPriority("normal");
    setSaving(false);
  }

  async function handleDeleteTask(taskId) {
    if (!user) return;

    const confirmed = window.confirm("Delete this task?");
    if (!confirmed) return;

    setErrorMessage("");

    const previousTasks = tasks;
    setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId));

    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", taskId)
      .eq("user_id", user.id);

    if (error) {
      setErrorMessage("Failed to delete task: " + error.message);
      setTasks(previousTasks);
    }
  }

  async function handleDragEnd(event) {
    const { active, over } = event;

    if (!over) return;

    const taskId = active.id;
    const newStatus = over.id;

    const existingTask = tasks.find((task) => task.id === taskId);

    if (!existingTask || existingTask.status === newStatus) return;

    setTasks((previousTasks) =>
      previousTasks.map((task) =>
        task.id === taskId ? { ...task, status: newStatus } : task
      )
    );

    const { error } = await supabase
      .from("tasks")
      .update({ status: newStatus })
      .eq("id", taskId)
      .eq("user_id", user.id);

    if (error) {
      setErrorMessage("Failed to update task status: " + error.message);
      await loadTasks(user.id);
    }
  }

  const filteredTasks = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    if (!keyword) return tasks;

    return tasks.filter((task) => {
      const titleMatch = task.title?.toLowerCase().includes(keyword);
      const descriptionMatch = task.description?.toLowerCase().includes(keyword);
      const priorityMatch = task.priority?.toLowerCase().includes(keyword);

      return titleMatch || descriptionMatch || priorityMatch;
    });
  }, [tasks, searchTerm]);

  const summary = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((task) => task.status === "done").length;
    const active = tasks.filter((task) => task.status !== "done").length;

    return { total, done, active };
  }, [tasks]);

  const tasksByColumn = useMemo(() => {
    return COLUMNS.reduce((groupedTasks, column) => {
      groupedTasks[column.id] = filteredTasks.filter((task) => task.status === column.id);
      return groupedTasks;
    }, {});
  }, [filteredTasks]);

  return (
    <main className="app-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">Kargo Assessment</p>
          <h1>Kanban Task Board</h1>
          <p className="hero-text">
            A Supabase-backed task board with anonymous guest access, drag-and-drop
            workflow updates, and persistent task storage.
          </p>
        </div>

        <div className="summary-card">
          <span>Total</span>
          <strong>{summary.total}</strong>
          <span>Active</span>
          <strong>{summary.active}</strong>
          <span>Done</span>
          <strong>{summary.done}</strong>
        </div>
      </header>

      <section className="create-panel">
        <form onSubmit={handleCreateTask}>
          <div className="form-row">
            <div className="field">
              <label>Task Title</label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Example: Review dock data pipeline"
              />
            </div>

            <div className="field small-field">
              <label>Priority</label>
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label>Description</label>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add short details about the task..."
            />
          </div>

          <button type="submit" disabled={saving}>
            {saving ? "Creating..." : "Create Task"}
          </button>
        </form>
      </section>

      <section className="search-panel">
        <div className="field">
          <label>Search Tasks</label>
          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search by title, description, or priority..."
          />
        </div>

        <p>
          Showing <strong>{filteredTasks.length}</strong> of <strong>{tasks.length}</strong> tasks
        </p>
      </section>

      {errorMessage && <div className="error-banner">{errorMessage}</div>}

      {loading ? (
        <section className="loading-card">Loading your guest task board...</section>
      ) : (
        <DndContext onDragEnd={handleDragEnd}>
          <section className="board">
            {COLUMNS.map((column) => (
              <Column
                key={column.id}
                column={column}
                tasks={tasksByColumn[column.id] || []}
                onDelete={handleDeleteTask}
              />
            ))}
          </section>
        </DndContext>
      )}
    </main>
  );
}

export default App;