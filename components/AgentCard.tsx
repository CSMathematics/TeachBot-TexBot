import React from 'react';
import { Agent, AgentStatus, AgentDomain, AgentCapability } from '../types';
import {
  Bot, FileText, Brain, CheckCircle, Loader2, Copy, Gauge,
  Lightbulb, AlertTriangle, ClipboardCheck, Network, ListChecks,
  GitBranch, GraduationCap, Shapes, Table, BookMarked,
  LayoutTemplate, Wrench, FileCheck, Presentation,
  Zap, Info, ExternalLink, ArrowRight,
} from 'lucide-react';
import { Card, CardContent, Button } from './ui';
import { cn } from '../lib/utils';

interface AgentCardProps {
  agent: Agent;
  agentCapability?: AgentCapability;
  variant?: 'compact' | 'full' | 'working';
  onClick?: () => void;
  onQuickAction?: () => void;
  onViewDetails?: () => void;
}

const ICON_MAP: Record<string, React.ReactNode> = {
  Brain: <Brain className="w-4 h-4" />,
  Bot: <Bot className="w-4 h-4" />,
  CheckCircle: <CheckCircle className="w-4 h-4" />,
  FileText: <FileText className="w-4 h-4" />,
  FileCheck: <FileCheck className="w-4 h-4" />,
  Copy: <Copy className="w-4 h-4" />,
  Gauge: <Gauge className="w-4 h-4" />,
  Lightbulb: <Lightbulb className="w-4 h-4" />,
  AlertTriangle: <AlertTriangle className="w-4 h-4" />,
  ClipboardCheck: <ClipboardCheck className="w-4 h-4" />,
  Network: <Network className="w-4 h-4" />,
  ListChecks: <ListChecks className="w-4 h-4" />,
  GitBranch: <GitBranch className="w-4 h-4" />,
  GraduationCap: <GraduationCap className="w-4 h-4" />,
  Shapes: <Shapes className="w-4 h-4" />,
  Table: <Table className="w-4 h-4" />,
  Presentation: <Presentation className="w-4 h-4" />,
  BookMarked: <BookMarked className="w-4 h-4" />,
  LayoutTemplate: <LayoutTemplate className="w-4 h-4" />,
  Wrench: <Wrench className="w-4 h-4" />,
};

const AgentCard: React.FC<AgentCardProps> = ({ agent, agentCapability, variant = 'working', onClick, onQuickAction, onViewDetails }) => {
  const icon = ICON_MAP[agent.icon] || <Bot className="w-4 h-4" />;
  const isWorking = agent.status === AgentStatus.WORKING;
  const isCompleted = agent.status === AgentStatus.COMPLETED;
  const isError = agent.status === AgentStatus.ERROR;
  const isEducation = agent.domain === AgentDomain.EDUCATION;
  const qa = agentCapability?.quickAction;

  if (variant === 'full') {
    return (
      <Card
        className={cn(
          "transition-colors duration-150 group hover:border-primary/40 flex flex-col"
        )}
      >
        <CardContent className="p-5 flex-1 flex flex-col">
          {/* Top section: icon + info */}
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-md bg-muted text-muted-foreground shrink-0 transition-colors">
              {icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-medium leading-none truncate">{agent.name}</h3>
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                  {isEducation ? 'ΕΚΠ' : 'ΕΓΓ'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">{agent.description}</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border/30">
            {qa && (
              <Button
                type="button"
                variant="default"
                size="sm"
                className="flex-1 gap-1.5 text-xs font-medium"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickAction?.();
                }}
              >
                {qa.tryAgent ? (
                  <Zap className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                )}
                {qa.labelEl}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                onViewDetails?.();
              }}
            >
              <Info className="w-4 h-4" aria-hidden="true" />
              Λεπτομέρειες
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Default: working/compact variant (used in ExamGenerator sidebar)
  return (
    <Card className={cn(
      "transition-colors",
      isWorking && "border-primary bg-primary/5",
      isCompleted && "bg-muted/40 opacity-85",
      isError && "border-destructive/50 bg-destructive/10"
    )}>
      <CardContent className="p-3.5 flex items-center space-x-3.5">
        <div className={cn(
          "p-2 rounded-md border shrink-0",
          isWorking ? "bg-primary/10 border-primary/20 text-primary" : "bg-background border-border text-muted-foreground",
          isCompleted && "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
        )}>
          {icon}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium leading-none truncate">{agent.name}</h3>
            {isWorking && <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />}
            {isCompleted && <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />}
          </div>
          <p className="text-xs text-muted-foreground mt-1 truncate">
            {isWorking ? "Σε εξέλιξη..." : agent.role}
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default AgentCard;