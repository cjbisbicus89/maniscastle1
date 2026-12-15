import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { 
  Play, 
  Pause, 
  Square, 
  RotateCcw, 
  Check, 
  X, 
  AlertTriangle, 
  Info, 
  FileText, 
  Settings, 
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Edit,
  Save,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Grid3X3,
  List,
  Search,
  Filter,
  MoreHorizontal,
  Plus,
  Minus,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  Upload,
  GitBranch,
  Circle,
  Diamond,
  Square as SquareIcon,
  Triangle,
  Hexagon,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Move,
  MousePointer
} from 'lucide-react';

/**
 * Workflow Designer Component - Sprint 4 Implementation
 * Frontend Specialist Implementation
 * 
 * Diseñador visual de flujos de trabajo con drag & drop
 * Constructor visual basado en nodos con validación en tiempo real
 */

interface WorkflowNode {
  id: string;
  type: 'start' | 'end' | 'task' | 'decision' | 'parallel' | 'merge' | 'delay' | 'webhook' | 'script' | 'approval' | 'notification';
  name: string;
  description?: string;
  position: {
    x: number;
    y: number;
  };
  config: {
    // Task node
    taskType?: string;
    taskData?: Record<string, any>;
    condition?: {
      field: string;
      operator: string;
      value: any;
    };
    delay?: {
      type: "fixed" | "business";
      duration: number;
      unit?: "seconds" | "minutes" | "hours" | "days";
    };
    webhook?: {
      url: string;
      method: "POST" | "GET";
      headers?: Record<string, string>;
      body?: any;
    };
    script?: {
      code: string;
      language?: string;
    };
    type?: string;
    approvers?: string[];
    requiredApprovals?: number;
    timeout?: number;
    [key: string]: any;
  };
  
  // Notification node
  notification?: {
    type: 'email' | 'sms' | 'push' | 'in_app';
    recipients: string[];
    template?: string;
    data?: Record<string, any>;
  };
  
  validation: {
    required: boolean;
    timeout?: number;
    retryPolicy?: {
      maxRetries: number;
      retryDelay: number;
    };
  };
}

interface WorkflowConnection {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourcePort?: string;
  targetPort?: string;
  condition?: {
    field: string;
    operator: string;
    value: any;
  };
  label?: string;
}

interface Workflow {
  id: string;
  name: string;
  description: string;
  category: 'user_management' | 'role_management' | 'permission_management' | 'approval' | 'notification' | 'integration' | 'custom';
  version: number;
  isActive: boolean;
  isPublished: boolean;
  trigger: {
    type: 'manual' | 'event' | 'schedule' | 'webhook' | 'condition';
    config: Record<string, any>;
  };
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
  variables: Array<{
    id: string;
    name: string;
    type: string;
    defaultValue?: any;
    description?: string;
    required: boolean;
  }>;
  settings: {
    timeout: number;
    retryPolicy: {
      maxRetries: number;
      retryDelay: number;
      backoffMultiplier: number;
    };
    errorHandling: {
      continueOnError: boolean;
      errorNode?: string;
      notifyOnError: boolean;
    };
    logging: {
      enabled: boolean;
      level: string;
    };
  };
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
    tags: Record<string, string>;
  };
}

interface WorkflowExecution {
  id: string;
  workflowId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  currentNodeId?: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  triggeredBy: string;
  nodeExecutions: Array<{
    nodeId: string;
    nodeName: string;
    status: string;
    startTime: Date;
    endTime?: Date;
    duration?: number;
    input: Record<string, any>;
    output?: Record<string, any>;
    error?: string;
  }>;
  logs: Array<{
    timestamp: Date;
    level: string;
    message: string;
    nodeId?: string;
  }>;
}

export default function WorkflowDesigner() {
  const [activeTab, setActiveTab] = useState('designer');
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [currentWorkflow, setCurrentWorkflow] = useState<Workflow | null>(null);
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null);
  const [selectedConnection, setSelectedConnection] = useState<WorkflowConnection | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [showNodeEditor, setShowNodeEditor] = useState(false);
  const [showConnectionEditor, setShowConnectionEditor] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [draggedNode, setDraggedNode] = useState<WorkflowNode | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 });

  // Mock data
  useEffect(() => {
    const mockWorkflows: Workflow[] = [
      {
        id: 'wf-1',
        name: 'User Onboarding Workflow',
        description: 'Automated onboarding process for new users',
        category: 'user_management',
        version: 1,
        isActive: true,
        isPublished: true,
        trigger: {
          type: 'event',
          config: { eventType: 'user_created' }
        },
        nodes: [
          {
            id: 'start',
            type: 'start',
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            validation: { required: true }
          },
          {
            id: 'create-profile',
            type: 'task',
            name: 'Create User Profile',
            position: { x: 300, y: 100 },
            config: {
              taskType: 'create_user_profile',
              taskData: {
                sendWelcomeEmail: true,
                assignDefaultRole: 'Sales User'
              }
            },
            validation: { required: true, timeout: 30000 }
          },
          {
            id: 'notify-manager',
            type: 'notification',
            name: 'Notify Manager',
            position: { x: 500, y: 100 },
            config: {
              type: 'email',
              recipients: ['manager@example.com'],
              template: 'new_user_notification',
              data: {
                userType: 'new_employee'
              }
            },
            validation: { required: true }
          },
          {
            id: 'end',
            type: 'end',
            name: 'End',
            position: { x: 700, y: 100 },
            config: {},
            validation: { required: true }
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start',
            targetNodeId: 'create-profile',
            label: 'Start Onboarding'
          },
          {
            id: 'conn-2',
            sourceNodeId: 'create-profile',
            targetNodeId: 'notify-manager',
            label: 'Profile Created'
          },
          {
            id: 'conn-3',
            sourceNodeId: 'notify-manager',
            targetNodeId: 'end',
            label: 'Notification Sent'
          }
        ],
        variables: [
          {
            id: 'user_id',
            name: 'User ID',
            type: 'string',
            required: true
          },
          {
            id: 'user_email',
            name: 'User Email',
            type: 'string',
            required: true
          }
        ],
        settings: {
          timeout: 300000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 5000,
            backoffMultiplier: 2
          },
          errorHandling: {
            continueOnError: false,
            notifyOnError: true
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        metadata: {
          createdBy: 'admin@frutossecos.local',
          createdAt: new Date('2026-04-01'),
          tags: {
            category: 'user_management',
            automation: 'onboarding'
          }
        }
      },
      {
        id: 'wf-2',
        name: 'Role Assignment Approval',
        description: 'Approval workflow for role assignments',
        category: 'approval',
        version: 1,
        isActive: true,
        isPublished: true,
        trigger: {
          type: 'event',
          config: { eventType: 'role_assignment_requested' }
        },
        nodes: [
          {
            id: 'start',
            type: 'start',
            name: 'Start',
            position: { x: 100, y: 100 },
            config: {},
            validation: { required: true }
          },
          {
            id: 'check-permissions',
            type: 'decision',
            name: 'Check Permissions',
            position: { x: 300, y: 100 },
            config: {
              condition: {
                field: 'user_role',
                operator: 'in',
                value: ['Administrator', 'System Manager']
              }
            },
            validation: { required: true }
          },
          {
            id: 'auto-approve',
            type: 'task',
            name: 'Auto Approve',
            position: { x: 500, y: 50 },
            config: {
              taskType: 'auto_approve_role',
              taskData: {
                reason: 'High privilege user'
              }
            },
            validation: { required: true }
          },
          {
            id: 'manual-approve',
            type: 'approval',
            name: 'Manual Approval',
            position: { x: 500, y: 150 },
            config: {
              approvers: ['manager@example.com'],
              requiredApprovals: 1,
              timeout: 86400000
            },
            validation: { required: true, timeout: 86400000 }
          },
          {
            id: 'end',
            type: 'end',
            name: 'End',
            position: { x: 700, y: 100 },
            config: {},
            validation: { required: true }
          }
        ],
        connections: [
          {
            id: 'conn-1',
            sourceNodeId: 'start',
            targetNodeId: 'check-permissions'
          },
          {
            id: 'conn-2',
            sourceNodeId: 'check-permissions',
            targetNodeId: 'auto-approve',
            condition: {
              field: 'is_high_privilege',
              operator: 'eq',
              value: true
            }
          },
          {
            id: 'conn-3',
            sourceNodeId: 'check-permissions',
            targetNodeId: 'manual-approve',
            condition: {
              field: 'is_high_privilege',
              operator: 'eq',
              value: false
            }
          },
          {
            id: 'conn-4',
            sourceNodeId: 'auto-approve',
            targetNodeId: 'end'
          },
          {
            id: 'conn-5',
            sourceNodeId: 'manual-approve',
            targetNodeId: 'end'
          }
        ],
        variables: [
          {
            id: 'user_role',
            name: 'User Role',
            type: 'string',
            required: true
          },
          {
            id: 'is_high_privilege',
            name: 'Is High Privilege',
            type: 'boolean',
            required: false
          }
        ],
        settings: {
          timeout: 86400000,
          retryPolicy: {
            maxRetries: 2,
            retryDelay: 10000,
            backoffMultiplier: 1.5
          },
          errorHandling: {
            continueOnError: false,
            notifyOnError: true
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        metadata: {
          createdBy: 'admin@frutossecos.local',
          createdAt: new Date('2026-04-02'),
          tags: {
            category: 'approval',
            automation: 'role_management'
          }
        }
      }
    ];
    setWorkflows(mockWorkflows);

    const mockExecutions: WorkflowExecution[] = [
      {
        id: 'exec-1',
        workflowId: 'wf-1',
        status: 'completed',
        progress: 100,
        currentNodeId: 'end',
        startTime: new Date('2026-04-06T10:30:00'),
        endTime: new Date('2026-04-06T10:32:00'),
        duration: 120000,
        triggeredBy: 'admin@frutossecos.local',
        nodeExecutions: [
          {
            nodeId: 'start',
            nodeName: 'Start',
            status: 'completed',
            startTime: new Date('2026-04-06T10:30:00'),
            endTime: new Date('2026-04-06T10:30:05'),
            duration: 5000,
            input: {},
            output: { started: true }
          },
          {
            nodeId: 'create-profile',
            nodeName: 'Create User Profile',
            status: 'completed',
            startTime: new Date('2026-04-06T10:30:05'),
            endTime: new Date('2026-04-06T10:31:00'),
            duration: 55000,
            input: { user_id: 'user123' },
            output: { profile_created: true, user_id: 'user123' }
          }
        ],
        logs: [
          {
            timestamp: new Date('2026-04-06T10:30:00'),
            level: 'info',
            message: 'Workflow execution started',
            nodeId: 'start'
          },
          {
            timestamp: new Date('2026-04-06T10:30:05'),
            level: 'info',
            message: 'Creating user profile',
            nodeId: 'create-profile'
          }
        ]
      }
    ];
    setExecutions(mockExecutions);
  }, []);

  // Node type configurations
  const nodeTypes = [
    { type: 'start', name: 'Start', icon: Circle, color: 'bg-green-500', description: 'Workflow starting point' },
    { type: 'end', name: 'End', icon: Circle, color: 'bg-red-500', description: 'Workflow ending point' },
    { type: 'task', name: 'Task', icon: SquareIcon, color: 'bg-blue-500', description: 'Execute a task' },
    { type: 'decision', name: 'Decision', icon: Diamond, color: 'bg-yellow-500', description: 'Make a decision' },
    { type: 'parallel', name: 'Parallel', icon: GitBranch, color: 'bg-purple-500', description: 'Execute in parallel' },
    { type: 'merge', name: 'Merge', icon: Hexagon, color: 'bg-indigo-500', description: 'Merge parallel paths' },
    { type: 'delay', name: 'Delay', icon: Pause, color: 'bg-orange-500', description: 'Wait for specified time' },
    { type: 'webhook', name: 'Webhook', icon: Upload, color: 'bg-pink-500', description: 'Call external API' },
    { type: 'script', name: 'Script', icon: FileText, color: 'bg-gray-500', description: 'Execute custom script' },
    { type: 'approval', name: 'Approval', icon: Check, color: 'bg-teal-500', description: 'Request approval' },
    { type: 'notification', name: 'Notification', icon: AlertTriangle, color: 'bg-cyan-500', description: 'Send notification' }
  ];

  // Get node icon
  const getNodeIcon = (type: string) => {
    const nodeType = nodeTypes.find(nt => nt.type === type);
    return nodeType?.icon || Circle;
  };

  // Get node color
  const getNodeColor = (type: string) => {
    const nodeType = nodeTypes.find(nt => nt.type === type);
    return nodeType?.color || 'bg-gray-500';
  };

  // Handle canvas zoom
  const handleZoom = (delta: number) => {
    setZoom(prevZoom => Math.max(0.5, Math.min(2, prevZoom + delta)));
  };

  // Handle node drag start
  const handleNodeDragStart = (e: React.MouseEvent, node: WorkflowNode) => {
    e.preventDefault();
    setIsDragging(true);
    setDraggedNode(node);
  };

  // Handle node drag
  const handleNodeDrag = (e: React.MouseEvent) => {
    if (!isDragging || !draggedNode || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left - canvasOffset.x) / zoom;
    const y = (e.clientY - rect.top - canvasOffset.y) / zoom;

    setDraggedNode({
      ...draggedNode,
      position: { x, y }
    });
  };

  // Handle node drag end
  const handleNodeDragEnd = () => {
    if (draggedNode && currentWorkflow) {
      const updatedNodes = currentWorkflow.nodes.map(node =>
        node.id === draggedNode.id ? draggedNode : node
      );
      setCurrentWorkflow({
        ...currentWorkflow,
        nodes: updatedNodes
      });
    }
    setIsDragging(false);
    setDraggedNode(null);
  };

  // Handle connection start
  const handleConnectionStart = (nodeId: string) => {
    setConnectingFrom(nodeId);
  };

  // Handle connection end
  const handleConnectionEnd = (targetNodeId: string) => {
    if (connectingFrom && connectingFrom !== targetNodeId) {
      const newConnection: WorkflowConnection = {
        id: `conn-${Date.now()}`,
        sourceNodeId: connectingFrom,
        targetNodeId
      };

      if (currentWorkflow) {
        const updatedWorkflow = {
          ...currentWorkflow,
          connections: [...currentWorkflow.connections, newConnection]
        };
        setCurrentWorkflow(updatedWorkflow);
      }
    }
    setConnectingFrom(null);
  };

  // Handle node selection
  const handleNodeSelect = (node: WorkflowNode) => {
    setSelectedNode(node);
    setSelectedConnection(null);
    setShowNodeEditor(true);
  };

  // Handle connection selection
  const handleConnectionSelect = (connection: WorkflowConnection) => {
    setSelectedConnection(connection);
    setSelectedNode(null);
    setShowConnectionEditor(true);
  };

  // Handle workflow execution
  const handleExecuteWorkflow = async (dryRun: boolean = false) => {
    if (!currentWorkflow) return;

    setIsExecuting(true);

    // Simulate execution
    const execution: WorkflowExecution = {
      id: `exec-${Date.now()}`,
      workflowId: currentWorkflow.id,
      status: 'running',
      progress: 0,
      currentNodeId: 'start',
      startTime: new Date(),
      triggeredBy: 'current-user',
      nodeExecutions: [],
      logs: []
    };

    setExecutions([...executions, execution]);

    // Simulate node execution
    for (let i = 0; i < currentWorkflow.nodes.length; i++) {
      const node = currentWorkflow.nodes[i];
      execution.currentNodeId = node.id;
      execution.progress = Math.round(((i + 1) / currentWorkflow.nodes.length) * 100);

      const nodeExecution = {
        nodeId: node.id,
        nodeName: node.name,
        status: 'completed',
        startTime: new Date(),
        endTime: new Date(Date.now() + Math.random() * 5000),
        duration: Math.random() * 5000,
        input: {},
        output: { success: true }
      };

      execution.nodeExecutions.push(nodeExecution);
      execution.logs.push({
        timestamp: new Date(),
        level: 'info',
        message: `Completed node: ${node.name}`,
        nodeId: node.id
      });

      setExecutions([...executions]);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    execution.status = 'completed';
    execution.endTime = new Date();
    execution.duration = Date.now() - execution.startTime.getTime();

    setExecutions([...executions]);
    setIsExecuting(false);

    if (!dryRun) {
      // Update workflow execution count
      const updatedWorkflow = {
        ...currentWorkflow,
        metadata: {
          ...currentWorkflow.metadata,
          updatedAt: new Date()
        }
      };
      setCurrentWorkflow(updatedWorkflow);
    }
  };

  // Filter workflows
  const filteredWorkflows = useMemo(() => {
    return workflows.filter(wf => {
      const matchesSearch = searchTerm === '' || 
        wf.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        wf.description.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesCategory = filterCategory === 'all' || wf.category === filterCategory;
      const matchesStatus = filterStatus === 'all' || 
        (filterStatus === 'active' && wf.isActive) ||
        (filterStatus === 'inactive' && !wf.isActive);
      
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [workflows, searchTerm, filterCategory, filterStatus]);

  // Render node
  const renderNode = (node: WorkflowNode, isDragged: boolean = false) => {
    const Icon = getNodeIcon(node.type);
    const color = getNodeColor(node.type);

    return (
      <div
        key={node.id}
        className={`absolute cursor-move ${isDragged ? 'opacity-50' : ''}`}
        style={{
          left: node.position.x * zoom,
          top: node.position.y * zoom,
          transform: `scale(${zoom})`
        }}
        onMouseDown={(e) => handleNodeDragStart(e, node)}
        onMouseMove={handleNodeDrag}
        onMouseUp={handleNodeDragEnd}
        onClick={() => handleNodeSelect(node)}
      >
        <div className={`relative group ${color} rounded-lg p-3 text-white shadow-lg transition-all hover:shadow-xl`}>
          <div className="flex items-center space-x-2">
            <Icon className="w-4 h-4" />
            <span className="text-sm font-medium">{node.name}</span>
          </div>
          
          {/* Connection ports */}
          <div className="absolute -left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-white rounded-full border-2 border-current" />
          <div className="absolute -right-2 top-1/2 transform -translate-y-1/2 w-4 h-4 bg-white rounded-full border-2 border-current" />
          <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 w-4 h-4 bg-white rounded-full border-2 border-current" />
          <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-4 h-4 bg-white rounded-full border-2 border-current" />
          
          {/* Hover actions */}
          <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
            <div className="bg-white rounded shadow-lg p-1 flex space-x-1">
              <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); handleConnectionStart(node.id); }}>
                <ArrowRight className="w-3 h-3" />
              </Button>
              <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); }}>
                <Edit className="w-3 h-3" />
              </Button>
              <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); }}>
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Render connection
  const renderConnection = (connection: WorkflowConnection) => {
    const sourceNode = currentWorkflow?.nodes.find(n => n.id === connection.sourceNodeId);
    const targetNode = currentWorkflow?.nodes.find(n => n.id === connection.targetNodeId);
    
    if (!sourceNode || !targetNode) return null;

    const x1 = (sourceNode.position.x + 100) * zoom;
    const y1 = (sourceNode.position.y + 25) * zoom;
    const x2 = targetNode.position.x * zoom;
    const y2 = (targetNode.position.y + 25) * zoom;

    return (
      <svg
        key={connection.id}
        className="absolute top-0 left-0 pointer-events-none"
        style={{ width: '100%', height: '100%' }}
      >
        <defs>
          <marker
            id={`arrowhead-${connection.id}`}
            markerWidth="10"
            markerHeight="10"
            refX="9"
            refY="3"
            orient="auto"
          >
            <polygon
              points="0 0, 10 3, 0 6"
              fill="#6b7280"
            />
          </marker>
        </defs>
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="#6b7280"
          strokeWidth="2"
          markerEnd={`url(#arrowhead-${connection.id})`}
          className="cursor-pointer"
          onClick={() => handleConnectionSelect(connection)}
        />
        {connection.label && (
          <text
            x={(x1 + x2) / 2}
            y={(y1 + y2) / 2}
            fill="#6b7280"
            fontSize="12"
            textAnchor="middle"
            className="pointer-events-none"
          >
            {connection.label}
          </text>
        )}
      </svg>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Workflow Designer</h2>
          <p className="text-muted-foreground">
            Visual workflow designer with drag & drop interface
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" onClick={() => setShowImport(true)}>
            <Upload className="w-4 h-4 mr-2" />
            Import
          </Button>
          <Button variant="outline" onClick={() => setShowExport(true)}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button variant="outline" onClick={() => setShowPreview(true)}>
            <Eye className="w-4 h-4 mr-2" />
            Preview
          </Button>
          <Button onClick={() => handleExecuteWorkflow(true)} disabled={isExecuting}>
            <Play className="w-4 h-4 mr-2" />
            Dry Run
          </Button>
          <Button onClick={() => handleExecuteWorkflow(false)} disabled={isExecuting}>
            <Play className="w-4 h-4 mr-2" />
            {isExecuting ? 'Executing...' : 'Execute'}
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="designer">Designer</TabsTrigger>
          <TabsTrigger value="workflows">Workflows</TabsTrigger>
          <TabsTrigger value="executions">Executions</TabsTrigger>
        </TabsList>

        {/* Designer Tab */}
        <TabsContent value="designer" className="space-y-4">
          {currentWorkflow ? (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
              {/* Node Palette */}
              <Card>
                <CardHeader>
                  <CardTitle>Node Palette</CardTitle>
                  <CardDescription>Drag nodes to canvas</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {nodeTypes.map((nodeType) => {
                      const Icon = nodeType.icon;
                      return (
                        <div
                          key={nodeType.type}
                          className={`p-3 border rounded-lg cursor-move hover:bg-accent ${nodeType.color}`}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/json', JSON.stringify({
                              type: nodeType.type,
                              name: nodeType.name
                            }));
                          }}
                        >
                          <div className="flex items-center space-x-2">
                            <Icon className="w-4 h-4 text-white" />
                            <div>
                              <div className="text-sm font-medium text-white">{nodeType.name}</div>
                              <div className="text-xs text-white opacity-75">{nodeType.description}</div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Canvas */}
              <Card className="lg:col-span-3">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{currentWorkflow.name}</CardTitle>
                    <div className="flex items-center space-x-2">
                      <div className="flex items-center space-x-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleZoom(-0.1)}
                        >
                          <ZoomOut className="w-4 h-4" />
                        </Button>
                        <span className="text-sm font-medium">{Math.round(zoom * 100)}%</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleZoom(0.1)}
                        >
                          <ZoomIn className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setZoom(1)}
                        >
                          <Maximize2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div
                    ref={canvasRef}
                    className="relative bg-gray-50 border rounded-lg"
                    style={{ height: '600px', overflow: 'auto' }}
                    onMouseMove={handleNodeDrag}
                    onMouseUp={handleNodeDragEnd}
                  >
                    {/* Grid background */}
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backgroundImage: `
                          linear-gradient(to right, #e5e7eb 1px, transparent 1px),
                          linear-gradient(to bottom, #e5e7eb 1px, transparent 1px)
                        `,
                        backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
                        transform: `scale(${zoom})`
                      }}
                    />

                    {/* Render connections */}
                    {currentWorkflow.connections.map(renderConnection)}

                    {/* Render nodes */}
                    {currentWorkflow.nodes.map(node => renderNode(node, draggedNode?.id === node.id))}

                    {/* Connection mode indicator */}
                    {connectingFrom && (
                      <div className="absolute top-4 right-4 bg-blue-500 text-white px-3 py-1 rounded-lg">
                        Connecting from {connectingFrom}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <GitBranch className="w-12 h-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Workflow Selected</h3>
                <p className="text-muted-foreground mb-4">Create or select a workflow to start designing</p>
                <Button onClick={() => setActiveTab('workflows')}>
                  <GitBranch className="w-4 h-4 mr-2" />
                  Browse Workflows
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Workflows Tab */}
        <TabsContent value="workflows" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Workflow Library</CardTitle>
                <div className="flex items-center space-x-2">
                  <Input
                    placeholder="Search workflows..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-64"
                  />
                  <Select value={filterCategory} onValueChange={setFilterCategory}>
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      <SelectItem value="user_management">User Management</SelectItem>
                      <SelectItem value="role_management">Role Management</SelectItem>
                      <SelectItem value="permission_management">Permission Management</SelectItem>
                      <SelectItem value="approval">Approval</SelectItem>
                      <SelectItem value="notification">Notification</SelectItem>
                      <SelectItem value="integration">Integration</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredWorkflows.map((workflow) => (
                  <Card key={workflow.id} className="cursor-pointer hover:bg-accent">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-semibold">{workflow.name}</h3>
                        <Badge variant={workflow.isActive ? 'default' : 'secondary'}>
                          {workflow.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">{workflow.description}</p>
                      <div className="flex items-center justify-between mb-3">
                        <Badge variant="outline">{workflow.category}</Badge>
                        <span className="text-xs text-muted-foreground">v{workflow.version}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-muted-foreground">
                          {workflow.nodes.length} nodes • {workflow.connections.length} connections
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            setCurrentWorkflow(workflow);
                            setActiveTab('designer');
                          }}
                        >
                          Open
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Executions Tab */}
        <TabsContent value="executions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Execution History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {executions.map((execution) => {
                  const workflow = workflows.find(w => w.id === execution.workflowId);
                  return (
                    <Card key={execution.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="space-y-1">
                            <h3 className="font-semibold">{workflow?.name || 'Unknown Workflow'}</h3>
                            <div className="flex items-center space-x-2">
                              <Badge variant={execution.status === 'completed' ? 'default' : 
                                execution.status === 'failed' ? 'destructive' : 'secondary'}>
                                {execution.status}
                              </Badge>
                              <span className="text-sm text-muted-foreground">
                                {execution.triggeredBy}
                              </span>
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {execution.startTime.toLocaleString()} • 
                              {execution.endTime ? ` • ${execution.endTime.toLocaleString()}` : ''}
                            </div>
                          </div>
                          <div className="text-right space-y-1">
                            <div className="text-sm">
                              <span className="font-medium">{execution.progress}%</span>
                            </div>
                            <Progress value={execution.progress} className="w-32" />
                            <div className="text-xs text-muted-foreground">
                              {execution.nodeExecutions.length} nodes
                            </div>
                          </div>
                        </div>
                        
                        {execution.logs.length > 0 && (
                          <div className="mt-3 pt-3 border-t">
                            <div className="space-y-1">
                              {execution.logs.slice(0, 3).map((log, index) => (
                                <div key={index} className="flex items-center space-x-2 text-sm">
                                  <span className="text-muted-foreground">{log.timestamp.toLocaleTimeString()}</span>
                                  <span className="text-muted-foreground">•</span>
                                  <span className={`font-medium ${
                                    log.level === 'error' ? 'text-red-500' : 
                                    log.level === 'warn' ? 'text-yellow-500' : 
                                    'text-green-500'
                                  }`}>
                                    {log.level.toUpperCase()}
                                  </span>
                                  <span>{log.message}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Node Editor Dialog */}
      <Dialog open={showNodeEditor} onOpenChange={setShowNodeEditor}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Node</DialogTitle>
            <DialogDescription>
              Configure node properties and settings
            </DialogDescription>
          </DialogHeader>
          {selectedNode && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="node-name">Name</Label>
                  <Input
                    id="node-name"
                    value={selectedNode.name}
                    onChange={(e) => setSelectedNode({ ...selectedNode, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="node-description">Description</Label>
                  <Textarea
                    id="node-description"
                    value={selectedNode.description || ''}
                    onChange={(e) => setSelectedNode({ ...selectedNode, description: e.target.value })}
                  />
                </div>
              </div>
              
              {/* Node-specific configuration */}
              {selectedNode.type === 'task' && (
                <div>
                  <Label>Task Configuration</Label>
                  <div className="space-y-2">
                    <div>
                      <Label htmlFor="task-type">Task Type</Label>
                      <Input
                        id="task-type"
                        value={selectedNode.config.taskType || ''}
                        onChange={(e) => {
                          setSelectedNode({
                            ...selectedNode,
                            config: { ...selectedNode.config, taskType: e.target.value }
                          });
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
              
              {selectedNode.type === 'decision' && (
                <div>
                  <Label>Decision Configuration</Label>
                  <div className="space-y-2">
                    <div>
                      <Label htmlFor="condition-field">Field</Label>
                      <Input
                        id="condition-field"
                        value={selectedNode.config.condition?.field || ''}
                        onChange={(e) => {
                          setSelectedNode({
                            ...selectedNode,
                            config: {
                              ...selectedNode.config,
                              condition: {
                                field: e.target.value || '',
                                operator: selectedNode.config.condition?.operator || 'equals',
                                value: selectedNode.config.condition?.value
                              }
                            }
                          });
                        }}
                      />
                    </div>
                    <div>
                      <Label htmlFor="condition-operator">Operator</Label>
                      <Select
                        value={selectedNode.config.condition?.operator || ''}
                        onValueChange={(value) => {
                          setSelectedNode({
                            ...selectedNode,
                            config: {
                              ...selectedNode.config,
                              condition: {
                                field: selectedNode.config.condition?.field || '',
                                operator: value || 'equals',
                                value: selectedNode.config.condition?.value
                              }
                            }
                          });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="eq">Equals</SelectItem>
                          <SelectItem value="ne">Not Equals</SelectItem>
                          <SelectItem value="gt">Greater Than</SelectItem>
                          <SelectItem value="lt">Less Than</SelectItem>
                          <SelectItem value="in">In</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}
              
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowNodeEditor(false)}>
                  Cancel
                </Button>
                <Button onClick={() => {
                  if (currentWorkflow && selectedNode) {
                    const updatedNodes = currentWorkflow.nodes.map(node =>
                      node.id === selectedNode.id ? selectedNode : node
                    );
                    setCurrentWorkflow({
                      ...currentWorkflow,
                      nodes: updatedNodes
                    });
                  }
                  setShowNodeEditor(false);
                }}>
                  Save
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Connection Editor Dialog */}
      <Dialog open={showConnectionEditor} onOpenChange={setShowConnectionEditor}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Connection</DialogTitle>
            <DialogDescription>
              Configure connection properties
            </DialogDescription>
          </DialogHeader>
          {selectedConnection && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="connection-label">Label</Label>
                <Input
                  id="connection-label"
                  value={selectedConnection.label || ''}
                  onChange={(e) => setSelectedConnection({ ...selectedConnection, label: e.target.value })}
                />
              </div>
              
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowConnectionEditor(false)}>
                  Cancel
                </Button>
                <Button onClick={() => {
                  if (currentWorkflow && selectedConnection) {
                    const updatedConnections = currentWorkflow.connections.map(conn =>
                      conn.id === selectedConnection.id ? selectedConnection : conn
                    );
                    setCurrentWorkflow({
                      ...currentWorkflow,
                      connections: updatedConnections
                    });
                  }
                  setShowConnectionEditor(false);
                }}>
                  Save
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Workflow Preview</DialogTitle>
            <DialogDescription>
              Preview workflow execution before running
            </DialogDescription>
          </DialogHeader>
          {currentWorkflow && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="font-semibold">Workflow Details</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Name:</span>
                      <span>{currentWorkflow.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Type:</span>
                      <span>{currentWorkflow.trigger.type}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Category:</span>
                      <span>{currentWorkflow.category}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Nodes:</span>
                      <span>{currentWorkflow.nodes.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Connections:</span>
                      <span>{currentWorkflow.connections.length}</span>
                    </div>
                  </div>
                </div>
                <div>
                  <h3 className="font-semibold">Validation Summary</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Start Node:</span>
                      <Badge variant={currentWorkflow.nodes.some(n => n.type === 'start') ? 'default' : 'destructive'}>
                        {currentWorkflow.nodes.some(n => n.type === 'start') ? 'Present' : 'Missing'}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>End Node:</span>
                      <Badge variant={currentWorkflow.nodes.some(n => n.type === 'end') ? 'default' : 'destructive'}>
                        {currentWorkflow.nodes.some(n => n.type === 'end') ? 'Present' : 'Missing'}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Isolated Nodes:</span>
                      <Badge variant="secondary">
                        {currentWorkflow.nodes.filter(n => {
                          const hasIncoming = currentWorkflow.connections.some(c => c.targetNodeId === n.id);
                          const hasOutgoing = currentWorkflow.connections.some(c => c.sourceNodeId === n.id);
                          return !hasIncoming && !hasOutgoing && n.type !== 'start';
                        }).length}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
              
              <div>
                <h3 className="font-semibold mb-2">Execution Flow</h3>
                <div className="border rounded-lg p-4">
                  <div className="space-y-2">
                    {currentWorkflow.nodes.map((node, index) => (
                      <div key={node.id} className="flex items-center space-x-2">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-medium ${getNodeColor(node.type)}`}>
                          {index + 1}
                        </div>
                        <div>
                          <div className="font-medium">{node.name}</div>
                          <div className="text-sm text-muted-foreground">{node.type}</div>
                        </div>
                        {index < currentWorkflow.nodes.length - 1 && (
                          <ArrowRight className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={showImport} onOpenChange={setShowImport}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import Workflow</DialogTitle>
            <DialogDescription>
              Import workflow from JSON file
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="border-2 border-dashed rounded-lg p-8 text-center">
              <Upload className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Drag and drop JSON file here</p>
              <Button variant="outline">Select File</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Export Dialog */}
      <Dialog open={showExport} onOpenChange={setShowExport}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Export Workflow</DialogTitle>
            <DialogDescription>
              Export workflow to JSON file
            </DialogDescription>
          </DialogHeader>
          {currentWorkflow && (
            <div className="space-y-4">
              <div>
                <Label>Export Format</Label>
                <Select defaultValue="json">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="json">JSON</SelectItem>
                    <SelectItem value="yaml">YAML</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={() => {
                const dataStr = JSON.stringify(currentWorkflow, null, 2);
                const dataBlob = new Blob([dataStr], { type: 'application/json' });
                const url = URL.createObjectURL(dataBlob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `${currentWorkflow.name}.json`;
                link.click();
                URL.revokeObjectURL(url);
                setShowExport(false);
              }}>
              <Download className="w-4 h-4 mr-2" />
              Download
            </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
