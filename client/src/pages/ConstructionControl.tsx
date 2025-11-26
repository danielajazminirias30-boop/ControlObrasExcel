import React, { useState, useEffect, useMemo } from 'react';
import { 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  BarChart3, 
  List, 
  Search, 
  Filter, 
  Calendar, 
  ChevronDown, 
  ChevronRight,
  Plus,
  Minus,
  Trash2,
  MoreHorizontal
} from 'lucide-react';
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card';
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from '@/components/ui/tabs';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell 
} from 'recharts';
import { parseActivities } from '@/lib/parser';
import { Activity, CategoryGroup } from '@/types';
import { format, startOfWeek, endOfWeek, isWithinInterval } from 'date-fns';
import { es } from 'date-fns/locale';

export default function ConstructionControl() {
  const [categories, setCategories] = useState<CategoryGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  
  // New Activity State
  const [newActivityOpen, setNewActivityOpen] = useState(false);
  const [newActivityData, setNewActivityData] = useState({ category: '', name: '' });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch('/data.txt');
        const text = await response.text();
        const parsedData = parseActivities(text);
        setCategories(parsedData);
        
        // Expand all by default
        const initialExpanded: Record<string, boolean> = {};
        parsedData.forEach(c => initialExpanded[c.name] = true);
        setExpandedCategories(initialExpanded);
      } catch (error) {
        console.error("Failed to load data", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const toggleCategory = (categoryName: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryName]: !prev[categoryName]
    }));
  };

  const updateActivity = (categoryId: string, activityId: number, updates: Partial<Activity>) => {
    setCategories(prev => prev.map(cat => {
      if (cat.name !== categoryId) return cat;

      const updatedActivities = cat.activities.map(act => {
        if (act.id !== activityId) return act;
        
        const newActivity = { ...act, ...updates, lastUpdated: new Date().toISOString() };
        
        // Logic: If status is completed, set progress to 100
        if (updates.status === 'completed' && act.status !== 'completed') {
          newActivity.progress = 100;
          newActivity.completedAt = new Date().toISOString();
        }
        
        // Logic: If progress is 100, set status to completed
        if (updates.progress === 100 && act.progress !== 100) {
          newActivity.status = 'completed';
          newActivity.completedAt = new Date().toISOString();
        }

        // Logic: If progress < 100 and status was completed, change to in-progress (pending)
        if (updates.progress !== undefined && updates.progress < 100 && act.status === 'completed') {
          newActivity.status = 'pending';
          newActivity.completedAt = undefined;
        }

        return newActivity;
      });

      // Recalculate category progress
      const totalProgress = updatedActivities.reduce((sum, a) => sum + a.progress, 0);
      const avgProgress = updatedActivities.length > 0 ? Math.round(totalProgress / updatedActivities.length) : 0;

      return {
        ...cat,
        activities: updatedActivities,
        totalProgress: avgProgress
      };
    }));
  };

  const handleAddActivity = () => {
    if (!newActivityData.category || !newActivityData.name) return;

    setCategories(prev => prev.map(cat => {
      if (cat.name !== newActivityData.category) return cat;

      // Find max ID across all categories to be safe, or just append to this one?
      // Let's find max ID globally
      let maxId = 0;
      prev.forEach(c => c.activities.forEach(a => { if (a.id > maxId) maxId = a.id; }));
      
      const newActivity: Activity = {
        id: maxId + 1,
        category: cat.name,
        name: newActivityData.name,
        notes: '',
        status: 'pending',
        progress: 0
      };

      const updatedActivities = [...cat.activities, newActivity];
      // Recalculate progress (new activity starts at 0, so total progress might drop slightly)
      const totalProgress = updatedActivities.reduce((sum, a) => sum + a.progress, 0);
      const avgProgress = Math.round(totalProgress / updatedActivities.length);

      return {
        ...cat,
        activities: updatedActivities,
        totalProgress: avgProgress
      };
    }));

    setNewActivityOpen(false);
    setNewActivityData({ category: '', name: '' });
  };

  const handleDeleteActivity = (categoryName: string, activityId: number) => {
    if (!confirm("¿Estás seguro de eliminar esta actividad?")) return;

    setCategories(prev => prev.map(cat => {
      if (cat.name !== categoryName) return cat;

      const updatedActivities = cat.activities.filter(a => a.id !== activityId);
      
      const totalProgress = updatedActivities.reduce((sum, a) => sum + a.progress, 0);
      const avgProgress = updatedActivities.length > 0 ? Math.round(totalProgress / updatedActivities.length) : 0;

      return {
        ...cat,
        activities: updatedActivities,
        totalProgress: avgProgress
      };
    }));
  };

  const filteredCategories = useMemo(() => {
    return categories.map(cat => {
      const filteredActivities = cat.activities.filter(act => {
        const matchesSearch = act.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesFilter = statusFilter === 'all' || act.status === statusFilter;
        return matchesSearch && matchesFilter;
      });
      
      return {
        ...cat,
        activities: filteredActivities
      };
    }).filter(cat => cat.activities.length > 0);
  }, [categories, searchQuery, statusFilter]);

  const overallProgress = useMemo(() => {
    if (categories.length === 0) return 0;
    const total = categories.reduce((sum, cat) => sum + cat.totalProgress, 0);
    return Math.round(total / categories.length);
  }, [categories]);

  const weeklySummary = useMemo(() => {
    const now = new Date();
    const start = startOfWeek(now, { weekStartsOn: 1 }); // Monday
    const end = endOfWeek(now, { weekStartsOn: 1 });

    const completedThisWeek: Activity[] = [];
    const inProgress: Activity[] = [];

    categories.forEach(cat => {
      cat.activities.forEach(act => {
        if (act.status === 'completed' && act.completedAt) {
          const completedDate = new Date(act.completedAt);
          if (isWithinInterval(completedDate, { start, end })) {
            completedThisWeek.push(act);
          }
        } else if (act.progress > 0 && act.progress < 100) {
          inProgress.push(act);
        }
      });
    });

    return { completedThisWeek, inProgress };
  }, [categories]);

  const chartData = useMemo(() => {
    return categories.map(cat => ({
      name: cat.name.length > 15 ? cat.name.substring(0, 15) + '...' : cat.name,
      fullname: cat.name,
      progress: cat.totalProgress,
      completed: cat.activities.filter(a => a.status === 'completed').length,
      total: cat.activities.length
    }));
  }, [categories]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground">Cargando datos de obra...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground font-sans p-4 md:p-8 max-w-[1600px] mx-auto space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-border pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-primary">Control de Obras</h1>
          <p className="text-muted-foreground mt-1">Gestión y seguimiento de actividades de construcción</p>
        </div>
        
        <div className="flex items-center gap-4">
            <Dialog open={newActivityOpen} onOpenChange={setNewActivityOpen}>
                <DialogTrigger asChild>
                    <Button className="gap-2">
                        <Plus className="w-4 h-4" /> Nueva Actividad
                    </Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Agregar Nueva Actividad</DialogTitle>
                        <DialogDescription>
                            Crear una nueva tarea en el cronograma de obra.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="category" className="text-right">
                                Categoría
                            </Label>
                            <Select 
                                value={newActivityData.category} 
                                onValueChange={(val) => setNewActivityData(prev => ({...prev, category: val}))}
                            >
                                <SelectTrigger className="col-span-3">
                                    <SelectValue placeholder="Seleccionar categoría" />
                                </SelectTrigger>
                                <SelectContent>
                                    {categories.map(c => (
                                        <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="name" className="text-right">
                                Nombre
                            </Label>
                            <Input 
                                id="name" 
                                value={newActivityData.name}
                                onChange={(e) => setNewActivityData(prev => ({...prev, name: e.target.value}))}
                                className="col-span-3" 
                                placeholder="Ej: Colocación de pisos"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setNewActivityOpen(false)}>Cancelar</Button>
                        <Button onClick={handleAddActivity} disabled={!newActivityData.category || !newActivityData.name}>Guardar</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Card className="w-full md:w-auto min-w-[300px]">
            <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="text-sm font-medium text-muted-foreground">Progreso General</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
                <div className="flex items-end justify-between mb-2">
                <span className="text-3xl font-bold">{overallProgress}%</span>
                <span className="text-sm text-muted-foreground mb-1">Total del proyecto</span>
                </div>
                <Progress value={overallProgress} className="h-2" />
            </CardContent>
            </Card>
        </div>
      </header>

      <Tabs defaultValue="activities" className="w-full">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <TabsList>
            <TabsTrigger value="activities" className="gap-2">
              <List className="w-4 h-4" /> Actividades
            </TabsTrigger>
            <TabsTrigger value="dashboard" className="gap-2">
              <BarChart3 className="w-4 h-4" /> Tablero de Control
            </TabsTrigger>
            <TabsTrigger value="pending" className="gap-2">
              <Clock className="w-4 h-4" /> Pendientes
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="activities" className="space-y-6 animate-in fade-in-50 duration-500">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-card p-4 rounded-lg border border-border shadow-sm">
            <div className="relative w-full md:w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar actividad..." 
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filtrar por estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los estados</SelectItem>
                  <SelectItem value="pending">Pendiente</SelectItem>
                  <SelectItem value="completed">Completa</SelectItem>
                  <SelectItem value="stopped">Detenida</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-6">
            {filteredCategories.map((category) => (
              <div key={category.name} className="border border-border rounded-lg overflow-hidden bg-card shadow-sm">
                <div 
                  className="flex items-center justify-between p-4 bg-muted/30 hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => toggleCategory(category.name)}
                >
                  <div className="flex items-center gap-3">
                    <Button variant="ghost" size="icon" className="h-6 w-6 p-0 hover:bg-transparent">
                      {expandedCategories[category.name] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </Button>
                    <h3 className="font-semibold text-lg">{category.name}</h3>
                    <Badge variant="outline" className="ml-2">{category.activities.length} items</Badge>
                  </div>
                  <div className="flex items-center gap-4 min-w-[200px]">
                    <div className="flex flex-col items-end w-full">
                      <span className="text-xs text-muted-foreground mb-1">{category.totalProgress}% Completado</span>
                      <Progress value={category.totalProgress} className="h-2 w-32" />
                    </div>
                  </div>
                </div>

                {expandedCategories[category.name] && (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[50px]">ID</TableHead>
                          <TableHead className="min-w-[300px]">Actividad</TableHead>
                          <TableHead className="w-[150px]">Estado</TableHead>
                          <TableHead className="w-[180px]">Progreso</TableHead>
                          <TableHead className="w-[180px]">Fecha Completado</TableHead>
                          <TableHead className="min-w-[200px]">Notas</TableHead>
                          <TableHead className="w-[50px]"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {category.activities.map((activity) => (
                          <TableRow key={activity.id} className={activity.status === 'completed' ? 'bg-green-50/50 dark:bg-green-950/10' : ''}>
                            <TableCell className="font-mono text-muted-foreground">{activity.id}</TableCell>
                            <TableCell className="font-medium">{activity.name}</TableCell>
                            <TableCell>
                              <Select 
                                value={activity.status} 
                                onValueChange={(val: any) => updateActivity(category.name, activity.id, { status: val })}
                              >
                                <SelectTrigger className={`h-8 w-[130px] ${
                                  activity.status === 'completed' ? 'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-900' : 
                                  activity.status === 'stopped' ? 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-900' : 
                                  ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="pending">Pendiente</SelectItem>
                                  <SelectItem value="completed">Completa</SelectItem>
                                  <SelectItem value="stopped">Detenida</SelectItem>
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Select 
                                  value={activity.progress.toString()} 
                                  onValueChange={(val) => updateActivity(category.name, activity.id, { progress: parseInt(val) as any })}
                                >
                                  <SelectTrigger className="h-8 w-[100px]">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="0">0%</SelectItem>
                                    <SelectItem value="25">25%</SelectItem>
                                    <SelectItem value="50">50%</SelectItem>
                                    <SelectItem value="75">75%</SelectItem>
                                    <SelectItem value="100">100%</SelectItem>
                                  </SelectContent>
                                </Select>
                                <div className="w-16 hidden md:block">
                                  <Progress value={activity.progress} className="h-1.5" />
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-muted-foreground text-sm">
                              {activity.completedAt ? (
                                <div className="flex flex-col">
                                  <span>{format(new Date(activity.completedAt), 'dd/MM/yyyy')}</span>
                                  <span className="text-xs opacity-70">{format(new Date(activity.completedAt), 'HH:mm')}</span>
                                </div>
                              ) : '-'}
                            </TableCell>
                            <TableCell>
                              <Input 
                                className="h-8 text-sm" 
                                placeholder="Agregar nota..." 
                                value={activity.notes}
                                onChange={(e) => updateActivity(category.name, activity.id, { notes: e.target.value })}
                              />
                            </TableCell>
                            <TableCell>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" className="h-8 w-8 p-0">
                                            <span className="sr-only">Abrir menú</span>
                                            <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem 
                                            className="text-red-600 focus:text-red-600"
                                            onClick={() => handleDeleteActivity(category.name, activity.id)}
                                        >
                                            <Trash2 className="mr-2 h-4 w-4" />
                                            Eliminar
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="dashboard" className="space-y-6 animate-in fade-in-50 duration-500">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card className="col-span-1 md:col-span-2 lg:col-span-2">
              <CardHeader>
                <CardTitle>Progreso por Categoría</CardTitle>
                <CardDescription>Avance porcentual de cada fase de la obra</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ left: 40, right: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} unit="%" />
                    <YAxis type="category" dataKey="name" width={150} tick={{fontSize: 12}} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      cursor={{fill: 'transparent'}}
                    />
                    <Bar dataKey="progress" radius={[0, 4, 4, 0]}>
                       {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={`hsl(var(--chart-${(index % 5) + 1}))`} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Resumen Semanal</CardTitle>
                <CardDescription>{format(new Date(), "'Semana del' d 'de' MMMM", { locale: es })}</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[350px] pr-4">
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-sm font-semibold text-green-600 mb-3 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" /> Completadas ({weeklySummary.completedThisWeek.length})
                      </h4>
                      {weeklySummary.completedThisWeek.length === 0 ? (
                        <p className="text-sm text-muted-foreground italic">No hay actividades completadas esta semana.</p>
                      ) : (
                        <ul className="space-y-3">
                          {weeklySummary.completedThisWeek.map(act => (
                            <li key={act.id} className="text-sm border-l-2 border-green-200 pl-3 py-1">
                              <p className="font-medium">{act.name}</p>
                              <p className="text-xs text-muted-foreground">{act.category}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <h4 className="text-sm font-semibold text-blue-600 mb-3 flex items-center gap-2">
                        <Clock className="w-4 h-4" /> En Progreso ({weeklySummary.inProgress.length})
                      </h4>
                      <ul className="space-y-3">
                        {weeklySummary.inProgress.map(act => (
                          <li key={act.id} className="space-y-1 border-l-2 border-blue-200 pl-3 py-1">
                            <div className="flex justify-between text-sm">
                              <span className="font-medium">{act.name}</span>
                              <span className="text-blue-600 font-bold">{act.progress}%</span>
                            </div>
                            <p className="text-xs text-muted-foreground">{act.category}</p>
                            <Progress value={act.progress} className="h-1.5 bg-blue-100" />
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="pending" className="space-y-6 animate-in fade-in-50 duration-500">
          <Card>
            <CardHeader>
              <CardTitle>Actividades Pendientes</CardTitle>
              <CardDescription>Listado de tareas por iniciar o en proceso</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-8">
                {categories.map(cat => {
                  const pendingActs = cat.activities.filter(a => a.status !== 'completed');
                  if (pendingActs.length === 0) return null;
                  
                  return (
                    <div key={cat.name} className="space-y-4">
                      <h3 className="font-semibold text-lg flex items-center gap-2 border-b pb-2">
                        {cat.name} 
                        <Badge variant="secondary">{pendingActs.length}</Badge>
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {pendingActs.map(act => (
                          <div key={act.id} className="p-4 rounded-lg border border-border bg-card hover:shadow-md transition-shadow relative overflow-hidden">
                            <div className={`absolute left-0 top-0 bottom-0 w-1 ${act.status === 'stopped' ? 'bg-red-500' : 'bg-blue-500'}`} />
                            <div className="flex justify-between items-start mb-2 pl-2">
                              <span className="text-xs font-mono text-muted-foreground">#{act.id}</span>
                              <Badge variant={act.status === 'stopped' ? 'destructive' : 'secondary'}>
                                {act.status === 'stopped' ? 'Detenida' : act.progress > 0 ? `${act.progress}%` : 'Pendiente'}
                              </Badge>
                            </div>
                            <h4 className="font-medium text-sm mb-4 pl-2 min-h-[40px]">{act.name}</h4>
                            <div className="pl-2">
                              <Select 
                                value={act.progress.toString()} 
                                onValueChange={(val) => updateActivity(cat.name, act.id, { progress: parseInt(val) as any })}
                              >
                                <SelectTrigger className="h-8 w-full text-xs">
                                  <SelectValue placeholder="Actualizar progreso" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="0">0% - Sin iniciar</SelectItem>
                                  <SelectItem value="25">25% - Iniciado</SelectItem>
                                  <SelectItem value="50">50% - A la mitad</SelectItem>
                                  <SelectItem value="75">75% - Avanzado</SelectItem>
                                  <SelectItem value="100">100% - Completar</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
