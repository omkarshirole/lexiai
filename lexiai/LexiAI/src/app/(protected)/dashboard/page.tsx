/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useMemo, useState, useCallback } from "react";
import { useSession } from "@/contexts/session-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle2,
  Calendar,
  Plus,
  Bell,
  Trash2,
  Clock,
  MessageSquare,
  FileText,
  BookOpen,
  ArrowRight,
  ListTodo,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

// Types
interface Task {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  dueDate?: Date;
  reminderTime?: Date;
  createdAt: Date;
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: Date;
  messages: Array<{ content: string }>;
}

interface DashboardData {
  Tasks: Task[];
  chatSessions: ChatSession[];
  stats: {
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    totalChatSessions: number;
    completionRate: number;
  };
}

type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

// ─── Completion Ring SVG ───
function CompletionRing({ rate }: { rate: number }) {
  const r = 20;
  const circ = 2 * Math.PI * r;
  const offset = circ - (rate / 100) * circ;
  return (
    <svg className="completion-ring" viewBox="0 0 52 52">
      <circle
        cx="26"
        cy="26"
        r={r}
        stroke="currentColor"
        className="text-muted/30"
      />
      <circle
        cx="26"
        cy="26"
        r={r}
        stroke="url(#ringGrad)"
        strokeDasharray={circ}
        strokeDashoffset={offset}
      />
      <defs>
        <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <text
        x="26"
        y="26"
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-foreground text-[11px] font-semibold"
      >
        {Math.round(rate)}%
      </text>
    </svg>
  );
}

// ─── Time-ago helper ───
function timeAgo(date: Date): string {
  const now = new Date();
  const d = new Date(date);
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return d.toLocaleDateString();
}

export default function DashboardPage() {
  const { user, loading } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    priority: "MEDIUM" as TaskPriority,
    dueDate: "",
    reminderTime: "",
  });

  const firstName = useMemo(
    () => user?.name?.split(" ")[0] || "Counsel",
    [user?.name]
  );

  // Simplified data fetching with better error handling
  const {
    data: dashboardData,
    isLoading: isLoadingData,
    error,
    refetch,
  } = useQuery({
    queryKey: ["dashboard-data", user?.id],
    queryFn: async (): Promise<DashboardData> => {
      const response = await fetch("/api/dashboard", {
        headers: {
          "Cache-Control": "no-cache",
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `HTTP error! status: ${response.status}`
        );
      }
      return response.json();
    },
    enabled: !!user,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
    retry: (failureCount, error: any) => {
      if (error?.message?.includes("401") || error?.message?.includes("403")) {
        return false;
      }
      return failureCount < 3;
    },
  });

  // Notifications query
  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async (): Promise<Task[]> => {
      const response = await fetch("/api/notifications");
      if (!response.ok) return [];
      const data = await response.json();
      return data.notifications || [];
    },
    enabled: !!user,
    staleTime: 60 * 1000, // 1 minute
    refetchInterval: 2 * 60 * 1000, // Check every 2 minutes
  });

  // Optimistic updates with proper error handling
  const createTaskMutation = useMutation({
    mutationFn: async (taskData: typeof newTask) => {
      const response = await fetch("/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskData.title,
          description: taskData.description || null,
          priority: taskData.priority,
          dueDate: taskData.dueDate || null,
          reminderTime: taskData.reminderTime || null,
        }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to create task");
      }
      return response.json();
    },
    onMutate: async (newTaskData) => {
      await queryClient.cancelQueries({
        queryKey: ["dashboard-data", user?.id],
      });

      const previousData = queryClient.getQueryData<DashboardData>([
        "dashboard-data",
        user?.id,
      ]);

      if (previousData) {
        const optimisticTask: Task = {
          id: `temp-${Date.now()}`,
          title: newTaskData.title,
          description: newTaskData.description || undefined,
          completed: false,
          priority: newTaskData.priority,
          dueDate: newTaskData.dueDate
            ? new Date(newTaskData.dueDate)
            : undefined,
          reminderTime: newTaskData.reminderTime
            ? new Date(newTaskData.reminderTime)
            : undefined,
          createdAt: new Date(),
        };

        queryClient.setQueryData<DashboardData>(
          ["dashboard-data", user?.id],
          (old) =>
            old
              ? {
                  ...old,
                  Tasks: [optimisticTask, ...old.Tasks],
                  stats: {
                    ...old.stats,
                    totalTasks: old.stats.totalTasks + 1,
                    pendingTasks: old.stats.pendingTasks + 1,
                  },
                }
              : old
        );
      }

      return { previousData };
    },
    onError: (err, variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(
          ["dashboard-data", user?.id],
          context.previousData
        );
      }
      toast({
        title: "Error",
        description: err.message || "Failed to create task",
        variant: "destructive",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-data", user?.id] });
      setNewTask({
        title: "",
        description: "",
        priority: "MEDIUM",
        dueDate: "",
        reminderTime: "",
      });
      setIsCreateDialogOpen(false);
      toast({
        title: "Success",
        description: "Task created successfully",
      });
    },
  });

  const toggleTaskMutation = useMutation({
    mutationFn: async ({
      taskId,
      completed,
    }: {
      taskId: string;
      completed: boolean;
    }) => {
      const response = await fetch(`/api/todos/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: !completed }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to update task");
      }
      return response.json();
    },
    onMutate: async ({ taskId, completed }) => {
      await queryClient.cancelQueries({
        queryKey: ["dashboard-data", user?.id],
      });
      const previousData = queryClient.getQueryData<DashboardData>([
        "dashboard-data",
        user?.id,
      ]);

      queryClient.setQueryData<DashboardData>(
        ["dashboard-data", user?.id],
        (old) =>
          old
            ? {
                ...old,
                Tasks: old.Tasks.map((task) =>
                  task.id === taskId ? { ...task, completed: !completed } : task
                ),
                stats: {
                  ...old.stats,
                  completedTasks: completed
                    ? old.stats.completedTasks - 1
                    : old.stats.completedTasks + 1,
                  pendingTasks: completed
                    ? old.stats.pendingTasks + 1
                    : old.stats.pendingTasks - 1,
                },
              }
            : old
      );

      return { previousData };
    },
    onError: (err, variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(
          ["dashboard-data", user?.id],
          context.previousData
        );
      }
      toast({
        title: "Error",
        description: err.message || "Failed to update task",
        variant: "destructive",
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Task updated successfully",
      });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const response = await fetch(`/api/todos/${taskId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to delete task");
      }
      return response.json();
    },
    onMutate: async (taskId) => {
      await queryClient.cancelQueries({
        queryKey: ["dashboard-data", user?.id],
      });
      const previousData = queryClient.getQueryData<DashboardData>([
        "dashboard-data",
        user?.id,
      ]);
      const taskToDelete = dashboardData?.Tasks.find(
        (task) => task.id === taskId
      );

      queryClient.setQueryData<DashboardData>(
        ["dashboard-data", user?.id],
        (old) =>
          old
            ? {
                ...old,
                Tasks: old.Tasks.filter((task) => task.id !== taskId),
                stats: {
                  ...old.stats,
                  totalTasks: old.stats.totalTasks - 1,
                  completedTasks: taskToDelete?.completed
                    ? old.stats.completedTasks - 1
                    : old.stats.completedTasks,
                  pendingTasks: !taskToDelete?.completed
                    ? old.stats.pendingTasks - 1
                    : old.stats.pendingTasks,
                },
              }
            : old
      );

      return { previousData, taskToDelete };
    },
    onError: (err, variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(
          ["dashboard-data", user?.id],
          context.previousData
        );
      }
      toast({
        title: "Error",
        description: err.message || "Failed to delete task",
        variant: "destructive",
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Task deleted successfully",
      });
    },
  });

  // Memoized callbacks
  const handleCreateTask = useCallback(() => {
    if (!newTask.title.trim()) {
      toast({
        title: "Error",
        description: "Task title is required",
        variant: "destructive",
      });
      return;
    }
    createTaskMutation.mutate(newTask);
  }, [newTask, createTaskMutation, toast]);

  const handleToggleTask = useCallback(
    (taskId: string, completed: boolean) => {
      toggleTaskMutation.mutate({ taskId, completed });
    },
    [toggleTaskMutation]
  );

  const handleDeleteTask = useCallback(
    (taskId: string) => {
      deleteTaskMutation.mutate(taskId);
    },
    [deleteTaskMutation]
  );

  const getPriorityColor = useCallback((priority: string) => {
    switch (priority) {
      case "URGENT":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
      case "HIGH":
        return "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300";
      case "MEDIUM":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300";
      case "LOW":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300";
    }
  }, []);

  // Loading state
  if (loading || isLoadingData) {
    return (
      <div className="page-container pt-8">
        <div className="flex flex-col gap-8">
          <div className="h-7 w-48 bg-muted rounded animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {Array(4)
              .fill(0)
              .map((_, i) => (
                <div
                  key={i}
                  className="h-28 bg-muted rounded-xl animate-pulse"
                />
              ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Array(3)
              .fill(0)
              .map((_, i) => (
                <div
                  key={i}
                  className="h-24 bg-muted rounded-xl animate-pulse"
                />
              ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 h-72 bg-muted rounded-xl animate-pulse" />
            <div className="h-72 bg-muted rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // Error state with retry
  if (error) {
    return (
      <div className="min-h-[60vh] w-full flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/20 flex items-center justify-center">
            <Sparkles className="w-7 h-7 text-red-500" />
          </div>
          <h2 className="text-xl font-semibold mb-2">
            Failed to load dashboard
          </h2>
          <p className="text-muted-foreground mb-4 max-w-sm">
            {error instanceof Error
              ? error.message
              : "Please try refreshing the page"}
          </p>
          <Button onClick={() => refetch()}>Retry</Button>
        </div>
      </div>
    );
  }

  const stats = dashboardData?.stats;
  const completionRate = stats?.completionRate ?? 0;

  return (
    <div className="page-container">
      <div className="flex flex-col gap-8">
        {/* ─── Header ─── */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex-1">
            <motion.h1
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="text-3xl font-bold tracking-tight text-foreground"
            >
              Welcome back, {firstName}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-muted-foreground mt-1"
            >
              Here&apos;s what&apos;s happening with your legal work today.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="flex items-center gap-3"
          >
            {notifications.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="relative bg-transparent"
              >
                <Bell className="w-4 h-4 mr-2" />
                Notifications
                <Badge className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 text-xs">
                  {notifications.length}
                </Badge>
              </Button>
            )}

            <Dialog
              open={isCreateDialogOpen}
              onOpenChange={setIsCreateDialogOpen}
            >
              <DialogTrigger asChild>
                <Button className="bg-primary hover:bg-primary/90 text-primary-foreground">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Task
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Task</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <Input
                    placeholder="Task title"
                    value={newTask.title}
                    onChange={(e) =>
                      setNewTask({ ...newTask, title: e.target.value })
                    }
                  />
                  <Textarea
                    placeholder="Description (optional)"
                    value={newTask.description}
                    onChange={(e) =>
                      setNewTask({ ...newTask, description: e.target.value })
                    }
                  />
                  <Select
                    value={newTask.priority}
                    onValueChange={(value: TaskPriority) =>
                      setNewTask({ ...newTask, priority: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LOW">Low Priority</SelectItem>
                      <SelectItem value="MEDIUM">Medium Priority</SelectItem>
                      <SelectItem value="HIGH">High Priority</SelectItem>
                      <SelectItem value="URGENT">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium">Due Date</label>
                      <Input
                        type="datetime-local"
                        value={newTask.dueDate}
                        onChange={(e) =>
                          setNewTask({ ...newTask, dueDate: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Reminder</label>
                      <Input
                        type="datetime-local"
                        value={newTask.reminderTime}
                        onChange={(e) =>
                          setNewTask({
                            ...newTask,
                            reminderTime: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setIsCreateDialogOpen(false)}
                      disabled={createTaskMutation.isPending}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleCreateTask}
                      disabled={createTaskMutation.isPending}
                    >
                      {createTaskMutation.isPending
                        ? "Creating..."
                        : "Create Task"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </motion.div>
        </motion.div>

        {/* ─── Stats Cards ─── */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {/* Total Tasks */}
          <Card className="relative overflow-hidden hover-lift">
            <div className="accent-bar accent-bar-blue" />
            <CardContent className="p-5 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground font-medium">Total Tasks</p>
                  <p className="text-2xl font-bold mt-1">
                    {stats?.totalTasks || 0}
                  </p>
                </div>
                <div className="stat-icon stat-icon-blue">
                  <ListTodo className="w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Completed */}
          <Card className="relative overflow-hidden hover-lift">
            <div className="accent-bar accent-bar-emerald" />
            <CardContent className="p-5 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground font-medium">Completed</p>
                  <p className="text-2xl font-bold mt-1">
                    {stats?.completedTasks || 0}
                  </p>
                </div>
                <div className="stat-icon stat-icon-emerald">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pending */}
          <Card className="relative overflow-hidden hover-lift">
            <div className="accent-bar accent-bar-amber" />
            <CardContent className="p-5 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground font-medium">Pending</p>
                  <p className="text-2xl font-bold mt-1">
                    {stats?.pendingTasks || 0}
                  </p>
                </div>
                <div className="stat-icon stat-icon-amber">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Completion Rate */}
          <Card className="relative overflow-hidden hover-lift">
            <div className="accent-bar accent-bar-violet" />
            <CardContent className="p-5 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground font-medium">Completion</p>
                  <p className="text-2xl font-bold mt-1">
                    {stats?.totalChatSessions || 0}
                    <span className="text-sm font-normal text-muted-foreground ml-1">chats</span>
                  </p>
                </div>
                <CompletionRing rate={completionRate} />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* ─── Quick Actions ─── */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Quick Actions
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link href="/services/chat" className="block">
              <div className="quick-action-card bg-card">
                <div className="qa-icon bg-blue-50 dark:bg-blue-900/20">
                  <MessageSquare className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="font-semibold text-foreground mb-1">AI Legal Chat</h3>
                <p className="text-sm text-muted-foreground">
                  Ask questions about Indian law
                </p>
                <ArrowRight className="w-4 h-4 text-muted-foreground absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </Link>

            <Link href="/services/contract-review" className="block">
              <div className="quick-action-card bg-card">
                <div className="qa-icon bg-emerald-50 dark:bg-emerald-900/20">
                  <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h3 className="font-semibold text-foreground mb-1">Contract Review</h3>
                <p className="text-sm text-muted-foreground">
                  Upload &amp; analyze contracts
                </p>
              </div>
            </Link>

            <Link href="/services/research" className="block">
              <div className="quick-action-card bg-card">
                <div className="qa-icon bg-violet-50 dark:bg-violet-900/20">
                  <BookOpen className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                </div>
                <h3 className="font-semibold text-foreground mb-1">Legal Research</h3>
                <p className="text-sm text-muted-foreground">
                  AI-powered legal insights
                </p>
              </div>
            </Link>
          </div>
        </motion.div>

        {/* ─── Main Content Grid ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Tasks */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.35 }}
            className="lg:col-span-2"
          >
            <Card className="relative overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-4">
                <CardTitle className="text-lg font-semibold">
                  Your Tasks
                </CardTitle>
                <span className="text-xs text-muted-foreground">
                  {stats?.pendingTasks || 0} pending
                </span>
              </CardHeader>
              <CardContent className="space-y-1 px-4 pb-4">
                {!dashboardData?.Tasks || dashboardData.Tasks.length === 0 ? (
                  <div className="text-center py-10">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-muted flex items-center justify-center">
                      <ListTodo className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <p className="text-muted-foreground text-sm mb-3">
                      No tasks yet. Create your first one!
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsCreateDialogOpen(true)}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Add Task
                    </Button>
                  </div>
                ) : (
                  dashboardData.Tasks.map((task: Task) => (
                    <div
                      key={task.id}
                      className={`task-row flex items-center justify-between p-3 rounded-lg border ${
                        task.completed
                          ? "bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200/50 dark:border-emerald-800/30"
                          : "bg-card border-border/50"
                      } ${
                        toggleTaskMutation.isPending ||
                        deleteTaskMutation.isPending
                          ? "opacity-50"
                          : ""
                      }`}
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <button
                          onClick={() =>
                            handleToggleTask(task.id, task.completed)
                          }
                          disabled={toggleTaskMutation.isPending}
                          className={`w-[18px] h-[18px] rounded-full border-2 mt-0.5 transition-all duration-200 disabled:cursor-not-allowed flex-shrink-0 ${
                            task.completed
                              ? "bg-emerald-500 border-emerald-500"
                              : "border-muted-foreground/40 hover:border-primary hover:scale-110"
                          }`}
                        >
                          {task.completed && (
                            <CheckCircle2 className="w-full h-full text-white p-px" />
                          )}
                        </button>
                        <div className="flex-1 min-w-0">
                          <h4
                            className={`font-medium text-sm ${
                              task.completed
                                ? "line-through text-muted-foreground"
                                : "text-card-foreground"
                            }`}
                          >
                            {task.title}
                          </h4>
                          {task.description && (
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">
                              {task.description}
                            </p>
                          )}
                          {task.dueDate && (
                            <div className="flex items-center gap-1 mt-1">
                              <Calendar className="w-3 h-3 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">
                                {new Date(task.dueDate).toLocaleDateString()}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                        <Badge
                          className={`${getPriorityColor(task.priority)} text-[10px] px-1.5 py-0.5`}
                          variant="secondary"
                        >
                          {task.priority}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteTask(task.id)}
                          disabled={deleteTaskMutation.isPending}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Recent Chat Sessions */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            <Card className="relative overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-4">
                <CardTitle className="text-lg font-semibold">
                  Recent Chats
                </CardTitle>
                <Link
                  href="/services/chat"
                  className="text-xs text-primary hover:underline"
                >
                  View all
                </Link>
              </CardHeader>
              <CardContent className="space-y-2 px-4 pb-4">
                {!dashboardData?.chatSessions ||
                dashboardData.chatSessions.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-muted flex items-center justify-center">
                      <MessageSquare className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <p className="text-muted-foreground text-sm mb-3">
                      No chat sessions yet
                    </p>
                    <Link href="/services/chat">
                      <Button variant="outline" size="sm">
                        <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                        Start Chat
                      </Button>
                    </Link>
                  </div>
                ) : (
                  dashboardData.chatSessions.map((session: ChatSession) => (
                    <Link
                      key={session.id}
                      href={`/services/chat/${session.id}`}
                      className="flex items-start gap-3 p-3 rounded-lg border border-border/50 bg-card hover:bg-accent/50 transition-colors group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-sm text-card-foreground truncate group-hover:text-primary transition-colors">
                          {session.title || "Untitled Chat"}
                        </h4>
                        {session.messages[0] && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {session.messages[0].content}
                          </p>
                        )}
                        <div className="text-[11px] text-muted-foreground mt-1">
                          {timeAgo(session.updatedAt)}
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
