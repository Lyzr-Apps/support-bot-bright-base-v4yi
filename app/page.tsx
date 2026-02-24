'use client'

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload'
import { cn, generateUUID } from '@/lib/utils'

import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Label } from '@/components/ui/label'

import { FiSend, FiMessageSquare, FiClock, FiSettings, FiSearch, FiAlertTriangle, FiCheckCircle, FiTrash2, FiRefreshCw, FiInfo, FiX, FiBookOpen, FiFileText, FiThumbsUp, FiThumbsDown, FiBell, FiSliders, FiDatabase, FiChevronLeft, FiChevronRight, FiArrowUp } from 'react-icons/fi'
import { HiOutlineSparkles, HiOutlineTicket } from 'react-icons/hi'
import { BiSupport } from 'react-icons/bi'

// ============================================================
// Constants
// ============================================================

const MANAGER_AGENT_ID = '699d5149297c32c1e1fbc997'
const FAQ_AGENT_ID = '699d5133781697ffbc75a5d2'
const ESCALATION_AGENT_ID = '699d51331e682554830d1129'
const RAG_ID = '699d5112e9e49857cb797ede'
const STORAGE_KEY = 'supporthub_conversations'

const FAQ_CATEGORIES = [
  { label: 'Product Info', message: 'I have a question about your products', icon: FiBookOpen },
  { label: 'Troubleshooting', message: 'I need help troubleshooting an issue', icon: FiRefreshCw },
  { label: 'Billing', message: 'I have a billing or account question', icon: FiFileText },
  { label: 'Shipping', message: 'I have a question about my order or shipping', icon: FiArrowUp },
  { label: 'General', message: 'I have a general question', icon: FiMessageSquare },
]

const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'bot',
    content: 'Welcome to SupportHub! How can I help you today? Feel free to ask about our products, billing, shipping, or any other questions.',
    timestamp: '2025-02-24T09:00:00Z',
    category: 'General',
    resolved: false,
    escalated: false,
    ticketId: '',
    suggestedActions: ['What products do you offer?', 'Check my order status', 'Help with billing'],
    rating: null,
  },
  {
    id: 'sample-2',
    role: 'user',
    content: 'My order #12345 has not arrived yet. It was supposed to be delivered last week.',
    timestamp: '2025-02-24T09:01:00Z',
  },
  {
    id: 'sample-3',
    role: 'bot',
    content: 'I understand your concern about order #12345. Let me look into the shipping status for you.\n\nBased on our records, your order was shipped via express delivery on February 15th. The current tracking shows it is in transit and may have experienced a delay at the regional distribution center.\n\n**Here is what I recommend:**\n- Check the tracking number in your confirmation email\n- Allow 1-2 additional business days for delivery\n- If it does not arrive by Wednesday, we can initiate a reshipment',
    timestamp: '2025-02-24T09:01:30Z',
    category: 'Shipping',
    resolved: true,
    escalated: false,
    ticketId: '',
    suggestedActions: ['Track my order', 'Request a refund', 'Contact shipping carrier'],
    rating: 'up',
  },
  {
    id: 'sample-4',
    role: 'user',
    content: 'The tracking link shows delivered but I never received it.',
    timestamp: '2025-02-24T09:02:00Z',
  },
  {
    id: 'sample-5',
    role: 'bot',
    content: 'I am sorry to hear that. Since the tracking shows delivered but you have not received your package, this requires further investigation by our support team.\n\nI have escalated this to a human agent who will help resolve this promptly.',
    timestamp: '2025-02-24T09:02:30Z',
    category: 'Shipping',
    resolved: false,
    escalated: true,
    ticketId: 'TKT-2025-00847',
    suggestedActions: ['View ticket details', 'Add more information'],
    rating: null,
    estimatedResponseTime: '2-4 hours',
  },
]

const SAMPLE_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-sample-1',
    title: 'My order #12345 has not arrived yet',
    messages: SAMPLE_MESSAGES.slice(0, 5),
    status: 'escalated',
    category: 'Shipping',
    createdAt: '2025-02-24T09:00:00Z',
    updatedAt: '2025-02-24T09:02:30Z',
  },
  {
    id: 'conv-sample-2',
    title: 'How to reset my password',
    messages: [
      { id: 's2-1', role: 'user', content: 'How to reset my password', timestamp: '2025-02-23T14:00:00Z' },
      { id: 's2-2', role: 'bot', content: 'To reset your password, go to Settings > Security > Change Password. You will receive a verification email.', timestamp: '2025-02-23T14:00:30Z', category: 'General', resolved: true, escalated: false, ticketId: '', suggestedActions: ['More about account security'], rating: 'up' },
    ],
    status: 'resolved',
    category: 'General',
    createdAt: '2025-02-23T14:00:00Z',
    updatedAt: '2025-02-23T14:00:30Z',
  },
  {
    id: 'conv-sample-3',
    title: 'Billing discrepancy on last invoice',
    messages: [
      { id: 's3-1', role: 'user', content: 'Billing discrepancy on last invoice', timestamp: '2025-02-22T10:00:00Z' },
      { id: 's3-2', role: 'bot', content: 'I can help with billing questions. Could you share the invoice number and the specific discrepancy you noticed?', timestamp: '2025-02-22T10:00:30Z', category: 'Billing', resolved: false, escalated: false, ticketId: '', suggestedActions: ['Share invoice details'], rating: null },
    ],
    status: 'open',
    category: 'Billing',
    createdAt: '2025-02-22T10:00:00Z',
    updatedAt: '2025-02-22T10:00:30Z',
  },
]

// ============================================================
// Types
// ============================================================

interface ChatMessage {
  id: string
  role: 'user' | 'bot'
  content: string
  timestamp: string
  category?: string
  resolved?: boolean
  escalated?: boolean
  ticketId?: string
  suggestedActions?: string[]
  rating?: 'up' | 'down' | null
  estimatedResponseTime?: string
}

interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
  status: 'resolved' | 'escalated' | 'open'
  category: string
  createdAt: string
  updatedAt: string
}

interface ActiveTicket {
  ticketId: string
  category: string
  estimatedResponseTime: string
  summary: string
}

// ============================================================
// Helpers
// ============================================================

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function formatTime(timestamp: string): string {
  try {
    const d = new Date(timestamp)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

function formatDate(timestamp: string): string {
  try {
    const d = new Date(timestamp)
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return ''
  }
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'resolved': return 'bg-green-100 text-green-800 border-green-200'
    case 'escalated': return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'open': return 'bg-blue-100 text-blue-800 border-blue-200'
    default: return 'bg-muted text-muted-foreground'
  }
}

// ============================================================
// Error Boundary
// ============================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// Typing Indicator
// ============================================================

function TypingIndicator() {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Avatar className="h-8 w-8 border border-primary/20">
        <AvatarFallback className="bg-primary text-primary-foreground text-xs font-serif">SH</AvatarFallback>
      </Avatar>
      <div className="bg-card border border-border/40 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

// ============================================================
// Escalation Card
// ============================================================

function EscalationCard({ ticketId, category, estimatedResponseTime }: { ticketId: string; category: string; estimatedResponseTime: string }) {
  return (
    <div className="mx-4 my-2">
      <Card className="border-amber-300 bg-amber-50/80 shadow-md">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-amber-200 flex items-center justify-center">
              <HiOutlineTicket className="w-5 h-5 text-amber-700" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-serif font-semibold text-amber-900 text-sm">Escalated to Human Support</h4>
              <p className="text-xs text-amber-700 mt-1">Your issue has been forwarded to a support specialist for further assistance.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="outline" className="text-xs border-amber-300 text-amber-800 bg-amber-100">
                  <HiOutlineTicket className="w-3 h-3 mr-1" />
                  {ticketId || 'Pending'}
                </Badge>
                {category && (
                  <Badge variant="outline" className="text-xs border-amber-300 text-amber-800 bg-amber-100">
                    {category}
                  </Badge>
                )}
                {estimatedResponseTime && (
                  <Badge variant="outline" className="text-xs border-amber-300 text-amber-800 bg-amber-100">
                    <FiClock className="w-3 h-3 mr-1" />
                    {estimatedResponseTime}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================
// Message Bubble
// ============================================================

function MessageBubble({ message, onRate }: { message: ChatMessage; onRate: (id: string, rating: 'up' | 'down') => void }) {
  const isUser = message.role === 'user'

  return (
    <div className={cn('flex gap-3 px-4 py-1.5', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser && (
        <Avatar className="h-8 w-8 border border-primary/20 flex-shrink-0 mt-1">
          <AvatarFallback className="bg-primary text-primary-foreground text-xs font-serif">SH</AvatarFallback>
        </Avatar>
      )}
      <div className={cn('max-w-[75%] flex flex-col', isUser ? 'items-end' : 'items-start')}>
        <div className={cn(
          'rounded-2xl px-4 py-3 shadow-sm',
          isUser
            ? 'bg-primary text-primary-foreground rounded-br-sm'
            : 'bg-card border border-border/40 text-card-foreground rounded-bl-sm'
        )}>
          {isUser ? (
            <p className="text-sm leading-relaxed">{message.content}</p>
          ) : (
            renderMarkdown(message.content)
          )}
        </div>

        {/* Suggested actions */}
        {!isUser && Array.isArray(message.suggestedActions) && message.suggestedActions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {message.suggestedActions.map((action, i) => (
              <button key={i} className="text-xs px-3 py-1.5 rounded-full border border-primary/30 text-primary bg-primary/5 hover:bg-primary/10 transition-colors">
                {action}
              </button>
            ))}
          </div>
        )}

        {/* Meta row */}
        <div className="flex items-center gap-2 mt-1 px-1">
          <span className="text-[10px] text-muted-foreground">{formatTime(message.timestamp)}</span>
          {!isUser && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => onRate(message.id, 'up')}
                className={cn('p-0.5 rounded hover:bg-muted transition-colors', message.rating === 'up' ? 'text-green-600' : 'text-muted-foreground/50 hover:text-green-600')}
                aria-label="Thumbs up"
              >
                <FiThumbsUp className="w-3 h-3" />
              </button>
              <button
                onClick={() => onRate(message.id, 'down')}
                className={cn('p-0.5 rounded hover:bg-muted transition-colors', message.rating === 'down' ? 'text-red-500' : 'text-muted-foreground/50 hover:text-red-500')}
                aria-label="Thumbs down"
              >
                <FiThumbsDown className="w-3 h-3" />
              </button>
            </div>
          )}
          {message.category && !isUser && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-primary/20 text-muted-foreground">{message.category}</Badge>
          )}
          {message.resolved && !isUser && (
            <FiCheckCircle className="w-3 h-3 text-green-600" />
          )}
        </div>
      </div>
      {isUser && (
        <Avatar className="h-8 w-8 border border-primary/20 flex-shrink-0 mt-1">
          <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">You</AvatarFallback>
        </Avatar>
      )}
    </div>
  )
}

// ============================================================
// Sidebar
// ============================================================

function AppSidebar({ activeView, onViewChange }: { activeView: string; onViewChange: (v: string) => void }) {
  const navItems = [
    { id: 'chat', label: 'Chat', icon: FiMessageSquare },
    { id: 'history', label: 'History', icon: FiClock },
    { id: 'settings', label: 'Settings', icon: FiSettings },
  ]

  return (
    <div className="w-16 lg:w-56 flex-shrink-0 bg-card border-r border-border/40 flex flex-col h-full">
      <div className="p-3 lg:p-4 flex items-center gap-2 border-b border-border/30">
        <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
          <BiSupport className="w-5 h-5 text-primary-foreground" />
        </div>
        <div className="hidden lg:block">
          <h1 className="font-serif font-semibold text-sm text-foreground tracking-wide">SupportHub</h1>
          <p className="text-[10px] text-muted-foreground">AI Customer Support</p>
        </div>
      </div>

      <nav className="flex-1 p-2 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = activeView === item.id
          return (
            <button
              key={item.id}
              onClick={() => onViewChange(item.id)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-secondary hover:text-secondary-foreground'
              )}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span className="hidden lg:block">{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="p-3 border-t border-border/30">
        <div className="hidden lg:block">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2 font-medium">Agents</p>
          <div className="space-y-1.5">
            <AgentStatusItem name="Coordinator" purpose="Manager" />
            <AgentStatusItem name="FAQ" purpose="Knowledge Base" />
            <AgentStatusItem name="Escalation" purpose="Zendesk" />
          </div>
        </div>
        <div className="lg:hidden flex flex-col items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-green-500" />
          <span className="text-[9px] text-muted-foreground">Online</span>
        </div>
      </div>
    </div>
  )
}

function AgentStatusItem({ name, purpose }: { name: string; purpose: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" />
      <div className="min-w-0">
        <p className="text-[11px] text-foreground truncate">{name}</p>
        <p className="text-[9px] text-muted-foreground truncate">{purpose}</p>
      </div>
    </div>
  )
}

// ============================================================
// Ticket Panel
// ============================================================

function TicketPanel({ ticket, onClose }: { ticket: ActiveTicket | null; onClose: () => void }) {
  if (!ticket) return null
  return (
    <div className="w-72 flex-shrink-0 bg-card border-l border-border/40 flex flex-col h-full">
      <div className="p-4 border-b border-border/30 flex items-center justify-between">
        <h3 className="font-serif font-semibold text-sm">Active Ticket</h3>
        <button onClick={onClose} className="p-1 rounded hover:bg-muted transition-colors">
          <FiX className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>
      <div className="p-4 space-y-4">
        <div>
          <Label className="text-xs text-muted-foreground">Ticket ID</Label>
          <p className="text-sm font-medium font-mono mt-0.5">{ticket.ticketId}</p>
        </div>
        <Separator />
        <div>
          <Label className="text-xs text-muted-foreground">Category</Label>
          <p className="text-sm mt-0.5">{ticket.category}</p>
        </div>
        <Separator />
        <div>
          <Label className="text-xs text-muted-foreground">Est. Response Time</Label>
          <p className="text-sm mt-0.5">{ticket.estimatedResponseTime}</p>
        </div>
        <Separator />
        <div>
          <Label className="text-xs text-muted-foreground">Summary</Label>
          <p className="text-sm mt-0.5 text-muted-foreground leading-relaxed">{ticket.summary}</p>
        </div>
        <div className="pt-2">
          <Badge className="bg-amber-100 text-amber-800 border-amber-200" variant="outline">
            <FiClock className="w-3 h-3 mr-1" />
            Awaiting Agent
          </Badge>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// Chat View
// ============================================================

function ChatView({
  messages,
  isLoading,
  inputValue,
  onInputChange,
  onSend,
  onChipClick,
  onRate,
  activeTicket,
  showTicketPanel,
  onToggleTicketPanel,
  onCloseTicketPanel,
  errorMessage,
  onRetry,
  activeAgentId,
}: {
  messages: ChatMessage[]
  isLoading: boolean
  inputValue: string
  onInputChange: (v: string) => void
  onSend: () => void
  onChipClick: (msg: string) => void
  onRate: (id: string, rating: 'up' | 'down') => void
  activeTicket: ActiveTicket | null
  showTicketPanel: boolean
  onToggleTicketPanel: () => void
  onCloseTicketPanel: () => void
  errorMessage: string
  onRetry: () => void
  activeAgentId: string | null
}) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isLoading])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onSend()
    }
  }

  const charCount = inputValue.length

  return (
    <div className="flex flex-1 h-full overflow-hidden">
      <div className="flex-1 flex flex-col h-full min-w-0">
        {/* Chat Header */}
        <div className="px-4 py-3 border-b border-border/30 bg-card/50 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9 border border-primary/20">
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-serif">SH</AvatarFallback>
            </Avatar>
            <div>
              <h2 className="font-serif font-semibold text-sm text-foreground">SupportHub Assistant</h2>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                <span className="text-[10px] text-muted-foreground">
                  {activeAgentId ? 'Processing...' : 'Online'}
                </span>
              </div>
            </div>
          </div>
          {activeTicket && !showTicketPanel && (
            <Button variant="outline" size="sm" className="text-xs gap-1.5" onClick={onToggleTicketPanel}>
              <HiOutlineTicket className="w-3.5 h-3.5" />
              View Ticket
            </Button>
          )}
        </div>

        {/* Message stream */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto py-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full px-6">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <HiOutlineSparkles className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-serif font-semibold text-lg text-foreground mb-1">Welcome to SupportHub</h3>
              <p className="text-sm text-muted-foreground text-center max-w-sm mb-6">
                Ask a question or choose a category below to get started. Our AI assistant is ready to help you.
              </p>
              <div className="flex flex-wrap justify-center gap-2 max-w-md">
                {FAQ_CATEGORIES.map((cat) => {
                  const CatIcon = cat.icon
                  return (
                    <button
                      key={cat.label}
                      onClick={() => onChipClick(cat.message)}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-primary/20 bg-card text-foreground text-sm hover:border-primary/40 hover:bg-primary/5 hover:shadow-sm transition-all"
                    >
                      <CatIcon className="w-4 h-4 text-primary" />
                      {cat.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {messages.map((msg) => (
                <React.Fragment key={msg.id}>
                  <MessageBubble message={msg} onRate={onRate} />
                  {msg.escalated && msg.ticketId && (
                    <EscalationCard
                      ticketId={msg.ticketId}
                      category={msg.category ?? ''}
                      estimatedResponseTime={msg.estimatedResponseTime ?? '2-4 hours'}
                    />
                  )}
                </React.Fragment>
              ))}
              {isLoading && <TypingIndicator />}
              {errorMessage && (
                <div className="mx-4 my-2">
                  <Card className="border-destructive/30 bg-destructive/5">
                    <CardContent className="p-3 flex items-center gap-3">
                      <FiAlertTriangle className="w-4 h-4 text-destructive flex-shrink-0" />
                      <p className="text-sm text-destructive flex-1">{errorMessage}</p>
                      <Button variant="outline" size="sm" onClick={onRetry} className="text-xs flex-shrink-0">
                        <FiRefreshCw className="w-3 h-3 mr-1" />
                        Retry
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input bar */}
        <div className="px-4 py-3 border-t border-border/30 bg-card/50 flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Input
                value={inputValue}
                onChange={(e) => {
                  if (e.target.value.length <= 500) {
                    onInputChange(e.target.value)
                  }
                }}
                onKeyDown={handleKeyDown}
                placeholder="Type your question..."
                className="pr-16 bg-background border-border/50 focus-visible:ring-primary/30 rounded-xl"
                disabled={isLoading}
              />
              <span className={cn('absolute right-3 top-1/2 -translate-y-1/2 text-[10px]', charCount > 450 ? 'text-amber-600' : 'text-muted-foreground/40')}>
                {charCount}/500
              </span>
            </div>
            <Button
              onClick={onSend}
              disabled={isLoading || inputValue.trim().length === 0}
              className="rounded-xl px-4 gap-1.5"
              size="default"
            >
              <FiSend className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Ticket side panel */}
      {showTicketPanel && activeTicket && (
        <TicketPanel ticket={activeTicket} onClose={onCloseTicketPanel} />
      )}
    </div>
  )
}

// ============================================================
// History View
// ============================================================

function HistoryView({
  conversations,
  searchQuery,
  onSearchChange,
  selectedConversation,
  onSelectConversation,
  onBackToList,
  onDeleteConversation,
}: {
  conversations: Conversation[]
  searchQuery: string
  onSearchChange: (v: string) => void
  selectedConversation: Conversation | null
  onSelectConversation: (c: Conversation) => void
  onBackToList: () => void
  onDeleteConversation: (id: string) => void
}) {
  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return conversations
    const q = searchQuery.toLowerCase()
    return conversations.filter(
      (c) =>
        (c.title ?? '').toLowerCase().includes(q) ||
        (c.category ?? '').toLowerCase().includes(q) ||
        (c.status ?? '').toLowerCase().includes(q)
    )
  }, [conversations, searchQuery])

  if (selectedConversation) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-4 py-3 border-b border-border/30 bg-card/50 flex items-center gap-3 flex-shrink-0">
          <button onClick={onBackToList} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
            <FiChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0">
            <h3 className="font-serif font-semibold text-sm truncate">{selectedConversation.title}</h3>
            <p className="text-[10px] text-muted-foreground">{formatDate(selectedConversation.createdAt)}</p>
          </div>
          <Badge variant="outline" className={cn('text-[10px] capitalize', getStatusColor(selectedConversation.status))}>
            {selectedConversation.status}
          </Badge>
        </div>
        <ScrollArea className="flex-1">
          <div className="py-4 space-y-1">
            {Array.isArray(selectedConversation.messages) && selectedConversation.messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} onRate={() => {}} />
            ))}
          </div>
        </ScrollArea>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border/30 bg-card/50 flex-shrink-0">
        <h2 className="font-serif font-semibold text-base mb-3">Conversation History</h2>
        <div className="relative">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search conversations..."
            className="pl-9 bg-background border-border/50 rounded-xl"
          />
        </div>
      </div>
      <ScrollArea className="flex-1">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4">
            <FiClock className="w-10 h-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground text-center">
              {searchQuery ? 'No conversations match your search' : 'No conversation history yet'}
            </p>
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {filtered.map((conv) => (
              <button
                key={conv.id}
                onClick={() => onSelectConversation(conv)}
                className="w-full text-left p-3 rounded-xl hover:bg-secondary/60 transition-all group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{conv.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{formatDate(conv.updatedAt)}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge variant="outline" className={cn('text-[10px] capitalize', getStatusColor(conv.status))}>
                      {conv.status}
                    </Badge>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteConversation(conv.id)
                      }}
                      className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-destructive/10 transition-all"
                      aria-label="Delete conversation"
                    >
                      <FiTrash2 className="w-3 h-3 text-destructive" />
                    </button>
                    <FiChevronRight className="w-4 h-4 text-muted-foreground/40" />
                  </div>
                </div>
                {conv.category && (
                  <Badge variant="outline" className="text-[10px] mt-1.5 border-primary/20 text-muted-foreground">{conv.category}</Badge>
                )}
              </button>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}

// ============================================================
// Settings View
// ============================================================

function SettingsView({
  escalationThreshold,
  onThresholdChange,
  notificationsEnabled,
  onNotificationsChange,
}: {
  escalationThreshold: number
  onThresholdChange: (v: number) => void
  notificationsEnabled: boolean
  onNotificationsChange: (v: boolean) => void
}) {
  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border/30 bg-card/50 flex-shrink-0">
        <h2 className="font-serif font-semibold text-base">Settings</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Configure your support experience</p>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6 max-w-2xl">
          {/* Escalation Settings */}
          <Card className="border-border/40 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <FiSliders className="w-4 h-4 text-primary" />
                <CardTitle className="font-serif text-sm">Escalation Settings</CardTitle>
              </div>
              <CardDescription className="text-xs">Configure when conversations are escalated to human support</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-xs text-muted-foreground">Failed attempts before escalation</Label>
                <div className="flex items-center gap-3 mt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onThresholdChange(Math.max(1, escalationThreshold - 1))}
                    disabled={escalationThreshold <= 1}
                    className="w-8 h-8 p-0"
                  >
                    -
                  </Button>
                  <span className="w-8 text-center font-medium text-lg">{escalationThreshold}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onThresholdChange(Math.min(5, escalationThreshold + 1))}
                    disabled={escalationThreshold >= 5}
                    className="w-8 h-8 p-0"
                  >
                    +
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground mt-2">
                  After {escalationThreshold} unresolved {escalationThreshold === 1 ? 'attempt' : 'attempts'}, your conversation will be escalated to a human agent.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Notification Settings */}
          <Card className="border-border/40 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <FiBell className="w-4 h-4 text-primary" />
                <CardTitle className="font-serif text-sm">Notifications</CardTitle>
              </div>
              <CardDescription className="text-xs">Manage your notification preferences</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm">Enable Notifications</Label>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Get notified about ticket updates and responses</p>
                </div>
                <Switch checked={notificationsEnabled} onCheckedChange={onNotificationsChange} />
              </div>
            </CardContent>
          </Card>

          {/* Knowledge Base */}
          <Card className="border-border/40 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <FiDatabase className="w-4 h-4 text-primary" />
                <CardTitle className="font-serif text-sm">Knowledge Base</CardTitle>
              </div>
              <CardDescription className="text-xs">Manage FAQ documents used by the support agent</CardDescription>
            </CardHeader>
            <CardContent>
              <KnowledgeBaseUpload ragId={RAG_ID} />
            </CardContent>
          </Card>

          {/* Agent Info */}
          <Card className="border-border/40 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <FiInfo className="w-4 h-4 text-primary" />
                <CardTitle className="font-serif text-sm">System Information</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-secondary/40">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Manager Agent</p>
                  <p className="text-xs font-medium mt-1 truncate">Support Coordinator</p>
                  <p className="text-[10px] text-muted-foreground font-mono mt-0.5 truncate">{MANAGER_AGENT_ID}</p>
                </div>
                <div className="p-3 rounded-lg bg-secondary/40">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">FAQ Agent</p>
                  <p className="text-xs font-medium mt-1 truncate">FAQ Resolution</p>
                  <p className="text-[10px] text-muted-foreground font-mono mt-0.5 truncate">{FAQ_AGENT_ID}</p>
                </div>
                <div className="p-3 rounded-lg bg-secondary/40">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Escalation Agent</p>
                  <p className="text-xs font-medium mt-1 truncate">Zendesk Integration</p>
                  <p className="text-[10px] text-muted-foreground font-mono mt-0.5 truncate">{ESCALATION_AGENT_ID}</p>
                </div>
                <div className="p-3 rounded-lg bg-secondary/40">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Knowledge Base</p>
                  <p className="text-xs font-medium mt-1 truncate">FAQ Documents</p>
                  <p className="text-[10px] text-muted-foreground font-mono mt-0.5 truncate">{RAG_ID}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </div>
  )
}

// ============================================================
// Main Page Component
// ============================================================

export default function Page() {
  // ---- State ----
  const [activeView, setActiveView] = useState<string>('chat')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [lastMessage, setLastMessage] = useState('')

  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversationId, setCurrentConversationId] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)

  const [failedAttempts, setFailedAttempts] = useState(0)
  const [escalationThreshold, setEscalationThreshold] = useState(2)
  const [activeTicket, setActiveTicket] = useState<ActiveTicket | null>(null)
  const [showTicketPanel, setShowTicketPanel] = useState(false)
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)

  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // ---- Load conversations from localStorage ----
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setConversations(parsed)
        }
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // ---- Save current conversation ----
  const saveCurrentConversation = useCallback((msgs: ChatMessage[], status: 'resolved' | 'escalated' | 'open', category: string) => {
    if (msgs.length === 0) return

    const firstUserMsg = msgs.find((m) => m.role === 'user')
    const title = firstUserMsg?.content?.slice(0, 60) ?? 'New Conversation'
    const now = new Date().toISOString()

    setConversations((prev) => {
      let updated: Conversation[]
      if (currentConversationId) {
        const exists = prev.find((c) => c.id === currentConversationId)
        if (exists) {
          updated = prev.map((c) =>
            c.id === currentConversationId
              ? { ...c, messages: msgs, status, category: category || c.category, updatedAt: now }
              : c
          )
        } else {
          updated = [{ id: currentConversationId, title, messages: msgs, status, category, createdAt: now, updatedAt: now }, ...prev]
        }
      } else {
        const newId = generateUUID()
        setCurrentConversationId(newId)
        updated = [{ id: newId, title, messages: msgs, status, category, createdAt: now, updatedAt: now }, ...prev]
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch {
        // ignore storage errors
      }
      return updated
    })
  }, [currentConversationId])

  // ---- Handle sending messages ----
  const handleSend = useCallback(async (overrideMessage?: string) => {
    const content = overrideMessage ?? inputValue.trim()
    if (!content || isLoading) return

    setErrorMessage('')
    setInputValue('')
    setLastMessage(content)

    const userMsg: ChatMessage = {
      id: generateUUID(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    }

    const updatedMessages = [...messages, userMsg]
    setMessages(updatedMessages)
    setIsLoading(true)
    setActiveAgentId(MANAGER_AGENT_ID)

    try {
      const result = await callAIAgent(content, MANAGER_AGENT_ID)

      let botContent = ''
      let resolved = false
      let escalated = false
      let ticketId = ''
      let category = ''
      let suggestedActions: string[] = []
      let estimatedResponseTime = ''

      if (result?.success && result?.response) {
        const agentData = result.response?.result

        if (agentData && typeof agentData === 'object') {
          botContent = agentData?.message ?? agentData?.text ?? agentData?.answer ?? result.response?.message ?? ''
          resolved = agentData?.resolved === true
          escalated = agentData?.escalated === true
          ticketId = agentData?.ticket_id ?? ''
          category = agentData?.category ?? ''
          suggestedActions = Array.isArray(agentData?.suggested_actions) ? agentData.suggested_actions : []
          estimatedResponseTime = agentData?.estimated_response_time ?? ''
        } else if (typeof agentData === 'string') {
          botContent = agentData
        } else {
          botContent = result.response?.message ?? 'I received your message. Let me look into that for you.'
        }
      } else {
        botContent = result?.response?.message ?? result?.error ?? 'Sorry, I was unable to process your request. Please try again.'
      }

      if (!botContent) {
        botContent = 'I received your message but could not generate a detailed response. Please try rephrasing your question.'
      }

      // Track failed attempts
      if (!resolved && !escalated) {
        setFailedAttempts((prev) => prev + 1)
      } else if (resolved) {
        setFailedAttempts(0)
      }

      const botMsg: ChatMessage = {
        id: generateUUID(),
        role: 'bot',
        content: botContent,
        timestamp: new Date().toISOString(),
        category,
        resolved,
        escalated,
        ticketId,
        suggestedActions,
        rating: null,
        estimatedResponseTime: estimatedResponseTime || (escalated ? '2-4 hours' : ''),
      }

      const finalMessages = [...updatedMessages, botMsg]
      setMessages(finalMessages)

      if (escalated && ticketId) {
        setActiveTicket({
          ticketId,
          category,
          estimatedResponseTime: estimatedResponseTime || '2-4 hours',
          summary: content,
        })
        setShowTicketPanel(true)
      }

      let convStatus: 'resolved' | 'escalated' | 'open' = 'open'
      if (escalated) convStatus = 'escalated'
      else if (resolved) convStatus = 'resolved'

      saveCurrentConversation(finalMessages, convStatus, category)

    } catch (err) {
      setErrorMessage('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [inputValue, messages, isLoading, failedAttempts, saveCurrentConversation])

  const handleChipClick = useCallback((msg: string) => {
    handleSend(msg)
  }, [handleSend])

  const handleRetry = useCallback(() => {
    if (lastMessage) {
      handleSend(lastMessage)
    }
  }, [lastMessage, handleSend])

  const handleRate = useCallback((messageId: string, rating: 'up' | 'down') => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, rating: m.rating === rating ? null : rating }
          : m
      )
    )
  }, [])

  const handleNewChat = useCallback(() => {
    setMessages([])
    setInputValue('')
    setCurrentConversationId('')
    setFailedAttempts(0)
    setActiveTicket(null)
    setShowTicketPanel(false)
    setErrorMessage('')
    setActiveView('chat')
  }, [])

  const handleDeleteConversation = useCallback((id: string) => {
    setConversations((prev) => {
      const updated = prev.filter((c) => c.id !== id)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch {
        // ignore
      }
      return updated
    })
    if (selectedConversation?.id === id) {
      setSelectedConversation(null)
    }
  }, [selectedConversation])

  // ---- Sample mode data ----
  const displayMessages = sampleMode && messages.length === 0 ? SAMPLE_MESSAGES : messages
  const displayConversations = sampleMode && conversations.length === 0 ? SAMPLE_CONVERSATIONS : conversations

  return (
    <ErrorBoundary>
      <div className="h-screen flex bg-background text-foreground overflow-hidden">
        {/* Sidebar */}
        <AppSidebar
          activeView={activeView}
          onViewChange={(v) => {
            setActiveView(v)
            setSelectedConversation(null)
          }}
        />

        {/* Main content area */}
        <div className="flex-1 flex flex-col h-full min-w-0">
          {/* Top bar with sample toggle and new chat */}
          <div className="px-4 py-2 border-b border-border/30 bg-card/30 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              {activeView === 'chat' && (
                <Button variant="outline" size="sm" onClick={handleNewChat} className="text-xs gap-1.5">
                  <FiMessageSquare className="w-3.5 h-3.5" />
                  New Chat
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={sampleMode}
                onCheckedChange={setSampleMode}
              />
            </div>
          </div>

          {/* View content */}
          <div className="flex-1 overflow-hidden">
            {activeView === 'chat' && (
              <ChatView
                messages={displayMessages}
                isLoading={isLoading}
                inputValue={inputValue}
                onInputChange={setInputValue}
                onSend={() => handleSend()}
                onChipClick={handleChipClick}
                onRate={handleRate}
                activeTicket={activeTicket}
                showTicketPanel={showTicketPanel}
                onToggleTicketPanel={() => setShowTicketPanel(true)}
                onCloseTicketPanel={() => setShowTicketPanel(false)}
                errorMessage={errorMessage}
                onRetry={handleRetry}
                activeAgentId={activeAgentId}
              />
            )}
            {activeView === 'history' && (
              <HistoryView
                conversations={displayConversations}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedConversation={selectedConversation}
                onSelectConversation={setSelectedConversation}
                onBackToList={() => setSelectedConversation(null)}
                onDeleteConversation={handleDeleteConversation}
              />
            )}
            {activeView === 'settings' && (
              <SettingsView
                escalationThreshold={escalationThreshold}
                onThresholdChange={setEscalationThreshold}
                notificationsEnabled={notificationsEnabled}
                onNotificationsChange={setNotificationsEnabled}
              />
            )}
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
