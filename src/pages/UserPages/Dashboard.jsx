import React, { useEffect, useState, useRef } from "react";
import { DndContext, closestCorners } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Bar } from "react-chartjs-2";
import "chart.js/auto";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import UserSidebar from "./UserSidebar";
import Column from "./Column";
import SortableItem from "./SortableItem";
import notificationSound from "./notification.mp3";

const UserDashboard = () => {
  const [tasks, setTasks] = useState({
    "To Do": [],
    "In Progress": [],
    Completed: [],
  });

  const [notes, setNotes] = useState(localStorage.getItem("notes") || "");
  const audioRef = useRef(new Audio(notificationSound));

  // 🔹 Ensure page starts from top when component loads
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const storedTasks = JSON.parse(localStorage.getItem("tasks")) || [];
    const categorizedTasks = {
      "To Do": storedTasks.filter((task) => task.status === 'incomplete'),
      "In Progress": storedTasks.filter((task) => task.status === 'in_progress'),
      Completed: storedTasks.filter((task) => task.status === 'complete'),
    };
    setTasks(categorizedTasks);
    checkDeadlines(storedTasks);
  }, []);

  // Add storage event listener to sync with other components
  useEffect(() => {
    const handleStorageChange = (e) => {
      console.log('Dashboard storage event:', e.key, e.newValue !== e.oldValue);
      if (e.key === 'tasks' && e.newValue !== e.oldValue) {
        try {
          const storedTasks = JSON.parse(e.newValue || '[]');
          console.log('Dashboard received updated tasks:', storedTasks);
          const categorizedTasks = {
            "To Do": storedTasks.filter((task) => task.status === 'incomplete'),
            "In Progress": storedTasks.filter((task) => task.status === 'in_progress'),
            Completed: storedTasks.filter((task) => task.status === 'complete'),
          };
          console.log('Dashboard categorized tasks:', categorizedTasks);
          setTasks(categorizedTasks);
        } catch (err) {
          console.error('Error parsing tasks from storage:', err);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("notes", notes);
  }, [notes]);

  const checkDeadlines = (tasks) => {
    const today = new Date().toISOString().split("T")[0];
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];

    tasks.forEach((task) => {
      if (task.dueDate && task.dueDate.split("T")[0] === today) {
        showNotification(`🚨 Task Due Today: "${task.title}"`, "bg-red-500 text-white");
      } else if (task.dueDate && task.dueDate.split("T")[0] === tomorrowStr) {
        showNotification(`⏳ Task Due Tomorrow: "${task.title}"`, "bg-yellow-500 text-black");
      }
    });
  };

  const showNotification = (message, bgClass) => {
    toast(
      <div className={`p-2 rounded-lg shadow-md font-semibold text-lg ${bgClass}`}>
        {message}
      </div>,
      { position: "top-right", autoClose: 5000, hideProgressBar: false }
    );
    audioRef.current.play();
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    console.log('Dashboard handleDragEnd:', active.id, over.id);

    const sourceColumn = Object.keys(tasks).find((column) =>
      tasks[column].some((task) => task._id === active.id)
    );
    const targetColumn = Object.keys(tasks).find((column) => tasks[column].some((task) => task._id === over.id)) || over.id;

    console.log('Source column:', sourceColumn, 'Target column:', targetColumn);

    if (!sourceColumn || !targetColumn || sourceColumn === targetColumn) return;

    setTasks((prevTasks) => {
      const updatedTasks = { ...prevTasks };
      const movedTask = updatedTasks[sourceColumn].find((task) => task._id === active.id);
      
      if (movedTask) {
        // Update task status based on target column
        let newStatus = 'incomplete';
        if (targetColumn === 'In Progress') {
          newStatus = 'in_progress';
        } else if (targetColumn === 'Completed') {
          newStatus = 'complete';
        }
        
        console.log('Updating task status to:', newStatus);
        
        const updatedTask = { ...movedTask, status: newStatus };
        
        updatedTasks[sourceColumn] = updatedTasks[sourceColumn].filter((task) => task._id !== active.id);
        updatedTasks[targetColumn] = [...(updatedTasks[targetColumn] || []), updatedTask];
        
        // Update localStorage with the new task status
        const allTasks = [...updatedTasks["To Do"], ...updatedTasks["In Progress"], ...updatedTasks["Completed"]];
        console.log('Saving all tasks to localStorage:', allTasks);
        localStorage.setItem("tasks", JSON.stringify(allTasks));
      }

      return updatedTasks;
    });
  };

  // Task Analytics Chart Data (Bar Graph)
  const chartData = {
    labels: ["To Do", "In Progress", "Completed"],
    datasets: [
      {
        label: "Number of Tasks",
        data: [
          tasks["To Do"].length,
          tasks["In Progress"].length,
          tasks.Completed.length,
        ],
        backgroundColor: ["#FF6384", "#FFCE56", "#36A2EB"],
      },
    ],
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-blue-100 to-gray-100">
      <UserSidebar />

      <div className="flex-1 p-6">
        <h2 className="text-4xl font-bold text-gray-900 mb-6 text-center bg-gradient-to-r from-blue-600 to-purple-600 text-transparent bg-clip-text">
          🚀 User Dashboard
        </h2>
        <ToastContainer position="top-right" autoClose={5000} hideProgressBar />

        {/* Kanban Board */}
        <div className="glassmorphism p-4 rounded-xl shadow-lg bg-gradient-to-br from-white/30 to-white/10 backdrop-blur-lg border border-white/20">
          <DndContext collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.keys(tasks).map((columnKey) => (
                <Column key={columnKey} title={columnKey} id={columnKey} className="w-[280px]">
                  <SortableContext items={tasks[columnKey].map((task) => task._id)} strategy={verticalListSortingStrategy}>
                    {tasks[columnKey].map((task) => (
                      <SortableItem key={task._id} id={task._id} task={task} />
                    ))}
                  </SortableContext>
                </Column>
              ))}
            </div>
          </DndContext>
        </div>

        {/* Task Analytics & Notes Section */}
        <div className="mt-10 flex flex-col lg:flex-row items-start gap-6">
          {/* Task Analytics Chart */}
          <div className="p-6 w-full lg:w-1/2 bg-white shadow-lg rounded-xl border border-gray-300">
            <h2 className="text-3xl font-extrabold text-gray-900 mb-4 text-center tracking-wide uppercase">
              📊 Task Analytics
            </h2>
            <Bar data={chartData} />
          </div>

          {/* Notes */}
          <div className="p-6 w-full lg:w-[590px] bg-green-900 text-white rounded-xl border-[12px] border-[#8B4501] shadow-lg flex flex-col">
            <h2 className="text-2xl font-bold text-yellow-400 mb-2 text-center">📌 Notes</h2>

            {/* Notes Input Field - Enlarged to match Task Analytics */}
            <textarea
              className="flex-1 bg-transparent border-none outline-none text-white text-lg p-7"
              placeholder="Write your notes here..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              autoFocus
              style={{
                fontFamily: "Chalkduster, Comic Sans MS, cursive",
                height: "320px",
                minHeight: "280px",
                textAlign: "left",
                resize: "none",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserDashboard;
