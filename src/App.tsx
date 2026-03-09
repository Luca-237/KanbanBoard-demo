import { useState, useEffect } from 'react';
import {
  DndContext,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
} from '@dnd-kit/core';

import type { DragOverEvent, DragEndEvent } from '@dnd-kit/core';

import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';

import { CSS } from '@dnd-kit/utilities';


type Priority = 'baja' | 'media' | 'alta';
type Task = { 
  id: string; 
  title: string; 
  priority: Priority 
};

type Columns = { [key: string]: Task[] };

const PRIORITY_COLORS: Record<Priority, string> = {
  baja: 'bg-green-600/20 border-green-500/50 text-green-200',
  media: 'bg-yellow-600/20 border-yellow-500/50 text-yellow-200',
  alta: 'bg-red-600/20 border-red-500/50 text-red-200',
};

const INITIAL_DATA: Columns = {
  todo: [
    { id: '1', title: 'Modularizar el código', priority: 'baja' },
    { id: '2', title: 'Tener un portafolio', priority: 'media' }
  ],
  doing: [
    { id: '3', title: 'Conseguir trabajo', priority: 'alta' }
  ],
  done: [{ id: '4', title: 'Subir una live demo', priority: 'media' }],
};

export default function App() {
  // Intentamos cargar datos previos, si no existen usamos INITIAL_DATA
  const [columns, setColumns] = useState<Columns>(() => {
    const saved = localStorage.getItem('kanban-data');
    return saved ? JSON.parse(saved) : INITIAL_DATA;
  });
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    
  );
  useEffect(() => {
    localStorage.setItem('kanban-data', JSON.stringify(columns));
  }, [columns]); 

  const findContainer = (id: string) => {
    if (id in columns) return id;
    return Object.keys(columns).find(key => 
      columns[key].some(item => item.id === id)
    );
  };

  const addTask = (colId: string) => {
    const title = window.prompt("Nombre de la tarea:");
    if (!title) return;
    
    const priorityInput = window.prompt("Prioridad (baja, media, alta):", "baja")?.toLowerCase();
    const priority = (priorityInput === 'media' || priorityInput === 'alta') ? priorityInput : 'baja' as Priority;

    const newTask: Task = { id: crypto.randomUUID(), title, priority };
    setColumns(prev => ({ ...prev, [colId]: [...prev[colId], newTask] }));
  };

  const deleteTask = (colId: string, taskId: string) => {
    setColumns(prev => ({
      ...prev,
      [colId]: prev[colId].filter(t => t.id !== taskId)
    }));
  };

///DRAG AND DROP
  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeContainer = findContainer(activeId);
    const overContainer = findContainer(overId);

    if (!activeContainer || !overContainer || activeContainer === overContainer) return;

    //Las tareas en done no pueden salir
    if (activeContainer === 'done') return;

    setColumns(prev => {
      const activeItems = prev[activeContainer];
      const overItems = prev[overContainer];
      const activeIndex = activeItems.findIndex(i => i.id === activeId);
      const overIndex = overItems.findIndex(i => i.id === overId);

      let newIndex;
      if (overId in prev) {
        newIndex = overItems.length;
      } else {
        newIndex = overIndex >= 0 ? overIndex : overItems.length;
      }

      return {
        ...prev,
        [activeContainer]: activeItems.filter(i => i.id !== activeId),
        [overContainer]: [
          ...overItems.slice(0, newIndex),
          activeItems[activeIndex],
          ...overItems.slice(newIndex)
        ]
      };
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeContainer = findContainer(active.id as string);
    const overContainer = findContainer(over.id as string);

    if (activeContainer && overContainer && activeContainer === overContainer) {
      const activeIndex = columns[activeContainer].findIndex(i => i.id === active.id);
      const overIndex = columns[overContainer].findIndex(i => i.id === over.id);

      if (activeIndex !== overIndex) {
        setColumns(prev => ({
          ...prev,
          [activeContainer]: arrayMove(prev[activeContainer], activeIndex, overIndex)
        }));
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white p-8 font-sans">
      <h1 className="text-3xl font-bold mb-10 text-center text-blue-400">Kanban Live Demo</h1>
      
      <div className="flex flex-wrap justify-center gap-6">
        <DndContext 
          sensors={sensors} 
          collisionDetection={closestCorners} 
          onDragOver={handleDragOver} 
          onDragEnd={handleDragEnd}
        >
          {Object.keys(columns).map(colId => (
            <KanbanColumn 
              key={colId}
              id={colId}
              title={colId}
              tasks={columns[colId]}
              addTask={addTask}
              onDeleteTask={deleteTask}
            />
          ))}
        </DndContext>
      </div>
    </div>
  );
}

function KanbanColumn({ id, title, tasks, addTask, onDeleteTask }: any) {
  const { setNodeRef } = useDroppable({ id });

  return (
    <div className="bg-slate-900 p-4 rounded-xl w-72 shadow-2xl border border-slate-800 flex flex-col">
      <div className="flex justify-between items-center mb-5">
        <h2 className="font-bold uppercase tracking-widest text-slate-500 text-sm">{title}</h2>
        <button 
          onClick={() => addTask(id)}
          className="bg-slate-800 hover:bg-blue-600 text-white w-8 h-8 rounded-full transition-all flex items-center justify-center border border-slate-700"
        >
          +
        </button>
      </div>

      <div ref={setNodeRef} className="flex-1 min-h-[300px]">
        <SortableContext items={tasks} strategy={verticalListSortingStrategy}>
          {tasks.map((task: Task) => (
            <TaskCard 
              key={task.id} 
              task={task} 
              onDelete={() => onDeleteTask(id, task.id)} 
            />
          ))}
        </SortableContext>
        {tasks.length === 0 && (
          <div className="h-full border-2 border-dashed border-slate-800 rounded-lg flex items-center justify-center text-slate-700 text-sm">
            Vacío
          </div>
        )}
      </div>
    </div>
  );
}

// --- Componente de Tarea (Sortable) ---
function TaskCard({ task, onDelete }: { task: Task; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 100 : 1,
  };

  const priorityStyle = PRIORITY_COLORS[task.priority];

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className={`p-4 mb-3 rounded-lg border group relative shadow-lg transition-all ${priorityStyle} ${isDragging ? 'scale-105' : 'scale-100'}`}
    >
      <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing pr-6">
        <div className="text-[10px] uppercase font-black mb-1 tracking-tighter opacity-60">
          Prioridad {task.priority}
        </div>
        <div className="font-semibold text-slate-100">{task.title}</div>
      </div>
      <button 
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="absolute top-2 right-2 text-white/30 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        ✕
      </button>
    </div>
  );
}