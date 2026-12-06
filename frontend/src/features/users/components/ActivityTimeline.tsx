import React, { useState, useEffect, useCallback } from 'react';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Clock, 
  Activity,
  AlertTriangle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Search,
  Filter
} from 'lucide-react';
import { auditApi } from '@/services/api/audit.api';
import { ActivityFilters } from '@/types/user.types';
import { ActivityLog } from '@/types/user.types';

interface ActivityEvent {
  id: string;
  timestamp: string;
  userId: string;
  userEmail: string;
  operation: string;
  subject: string;
  subjectType: string;
  subjectId: string;
  status: 'success' | 'failed' | 'pending';
  details: any;
  ipAddress: string;
  userAgent: string;
  sessionId: string;
  module: string;
  doctype: string;
  docname: string;
  duration: number;
  changes: any;
}

interface ActivitySummary {
  totalActivities: number;
  activitiesByUser: Record<string, number>;
  activitiesByOperation: Record<string, number>;
  activitiesByModule: Record<string, number>;
  activitiesByStatus: Record<string, number>;
}

interface ActivityTimelineProps {
  className?: string;
}

/**
 * Activity Timeline Component - Real Implementation
 * 
 * Timeline interactivo para visualizar actividades de usuarios
 * Conectado a la API real del BFF via auditApi.getActivityLogs()
 */
const ActivityTimeline: React.FC<ActivityTimelineProps> = ({ className }) => {
  // State
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ActivitySummary | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedActivity, setSelectedActivity] = useState<ActivityEvent | null>(null);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [showFiltersPanel, setShowFiltersPanel] = useState<boolean>(false);

  // Cargar actividades
  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Construir filtros para la API
      const filters: ActivityFilters = {
        user: searchQuery || undefined,
        limit: 100
      };

      // Llamar a la API real del BFF
      const response = await auditApi.getActivityLogs(filters);
      
      if (response.success && response.data) {
        // Convertir ActivityLog a ActivityEvent para mantener compatibilidad con UI
        const activities: ActivityEvent[] = response.data.map((log: ActivityLog) => ({
          id: log.name || '',
          timestamp: log.creation || new Date().toISOString(),
          userId: log.owner || '',
          userEmail: log.owner || '',
          operation: 'create', // Default ya que ActivityLog no tiene action
          subject: `${log.doctype}: ${log.name}`,
          subjectType: log.doctype || 'Unknown',
          subjectId: log.name || '',
          status: 'success', // Default ya que ActivityLog no tiene status
          details: log.data || {},
          ipAddress: '', // ActivityLog no tiene ip_address
          userAgent: '', // ActivityLog no tiene user_agent
          sessionId: '', // ActivityLog no tiene session_id
          module: 'Unknown', // ActivityLog no tiene module
          doctype: log.doctype || '',
          docname: log.name || '',
          duration: 0,
          changes: {}
        }));

        setActivities(activities);
        
        // Generar resumen
        const summary: ActivitySummary = {
          totalActivities: activities.length,
          activitiesByUser: activities.reduce((acc, activity) => {
            acc[activity.userEmail] = (acc[activity.userEmail] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
          activitiesByOperation: activities.reduce((acc, activity) => {
            acc[activity.operation] = (acc[activity.operation] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
          activitiesByModule: activities.reduce((acc, activity) => {
            acc[activity.module] = (acc[activity.module] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
          activitiesByStatus: activities.reduce((acc, activity) => {
            acc[activity.status] = (acc[activity.status] || 0) + 1;
            return acc;
          }, {} as Record<string, number>)
        };
        
        setSummary(summary);
      } else {
        setActivities([]);
        setSummary({
          totalActivities: 0,
          activitiesByUser: {},
          activitiesByOperation: {},
          activitiesByModule: {},
          activitiesByStatus: {}
        });
      }
    } catch (err) {
      setError('Failed to load activities from server');
      console.error('Error loading activities:', err);
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  // Cargar actividades al montar y cuando cambian los filtros
  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  // Manejar cambio de búsqueda
  const handleSearch = (value: string) => {
    setSearchQuery(value);
  };

  // Refrescar actividades
  const handleRefresh = () => {
    loadActivities();
  };

  // Toggle día expandido
  const toggleDayExpansion = (day: string) => {
    setExpandedDays(prev => {
      const newSet = new Set(prev);
      if (newSet.has(day)) {
        newSet.delete(day);
      } else {
        newSet.add(day);
      }
      return newSet;
    });
  };

  // Agrupar actividades por día
  const activitiesByDay = activities.reduce((acc, activity) => {
    const day = format(parseISO(activity.timestamp), 'yyyy-MM-dd');
    if (!acc[day]) {
      acc[day] = [];
    }
    acc[day].push(activity);
    return acc;
  }, {} as Record<string, ActivityEvent[]>);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Activity Timeline
              </CardTitle>
              <CardDescription>
                Monitor and track all user activities in real-time
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Búsqueda */}
          <div className="flex gap-4 mb-6">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search activities..."
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFiltersPanel(!showFiltersPanel)}
            >
              <Filter className="h-4 w-4 mr-2" />
              Filters
            </Button>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <div className="space-y-2 pl-4">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Activities */}
          {!loading && !error && activities.length === 0 && (
            <div className="text-center py-12">
              <Activity className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium text-muted-foreground mb-2">
                No activities found
              </h3>
              <p className="text-sm text-muted-foreground">
                Try adjusting your search
              </p>
            </div>
          )}

          {!loading && !error && activities.length > 0 && (
            <ScrollArea className="h-[600px]">
              <div className="space-y-6">
                {Object.entries(activitiesByDay)
                  .sort(([a], [b]) => b.localeCompare(a))
                  .map(([day, dayActivities]) => (
                    <div key={day} className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-medium">
                          {format(parseISO(day), 'EEEE, MMMM d, yyyy')}
                        </h3>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">
                            {dayActivities.length} activities
                          </Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleDayExpansion(day)}
                          >
                            {expandedDays.has(day) ? 'Hide' : 'Show'}
                          </Button>
                        </div>
                      </div>

                      {expandedDays.has(day) && (
                        <div className="space-y-3 pl-4 border-l-2 border-muted">
                          {dayActivities
                            .sort((a, b) => 
                              new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
                            )
                            .map((activity) => (
                              <div
                                key={activity.id}
                                className="relative flex items-start gap-4 p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors cursor-pointer"
                                onClick={() => setSelectedActivity(activity)}
                              >
                                <div className="flex-shrink-0 mt-1">
                                  {activity.status === 'success' ? (
                                    <CheckCircle className="h-4 w-4 text-green-600" />
                                  ) : activity.status === 'failed' ? (
                                    <XCircle className="h-4 w-4 text-red-600" />
                                  ) : (
                                    <Clock className="h-4 w-4 text-yellow-600" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Badge variant="outline">
                                      {activity.operation}
                                    </Badge>
                                    <span className="text-sm text-muted-foreground">
                                      {formatDistanceToNow(parseISO(activity.timestamp), { addSuffix: true })}
                                    </span>
                                  </div>
                                  <p className="font-medium">{activity.subject}</p>
                                  <p className="text-sm text-muted-foreground">
                                    by {activity.userEmail}
                                  </p>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Activity Detail Modal */}
      {selectedActivity && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-background rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium">Activity Details</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedActivity(null)}
                >
                  ×
                </Button>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Operation</label>
                    <p className="font-medium">{selectedActivity.operation}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Status</label>
                    <p className="font-medium">{selectedActivity.status}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">User</label>
                    <p className="font-medium">{selectedActivity.userEmail}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Time</label>
                    <p className="font-medium">
                      {format(parseISO(selectedActivity.timestamp), 'PPpp')}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Module</label>
                    <p className="font-medium">{selectedActivity.module}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Type</label>
                    <p className="font-medium">{selectedActivity.subjectType}</p>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-muted-foreground">Subject</label>
                  <p className="font-medium">{selectedActivity.subject}</p>
                </div>

                {selectedActivity.details && Object.keys(selectedActivity.details).length > 0 && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Details</label>
                    <pre className="mt-1 bg-muted p-3 rounded text-sm overflow-x-auto">
                      {JSON.stringify(selectedActivity.details, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ActivityTimeline;
