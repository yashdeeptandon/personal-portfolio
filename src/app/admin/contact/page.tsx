"use client";

import { useEffect, useState, useCallback } from "react";
import { ArrowUp, Loader2, MessagesSquare, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import StatusMessage from "@/components/ui/StatusMessage";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Badge, { type BadgeVariant } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

interface ContactReply {
  message: string;
  sentAt: string;
  sentBy?: string;
}

interface ContactMessage {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  phone?: string;
  company?: string;
  status: "new" | "read" | "replied" | "archived";
  priority: "low" | "medium" | "high";
  source: string;
  replies?: ContactReply[];
  createdAt: string;
  updatedAt: string;
}

interface ContactListResponse {
  success: boolean;
  data: ContactMessage[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

const STATUS_BADGE: Record<string, BadgeVariant> = {
  new: "info",
  read: "warning",
  replied: "success",
  archived: "neutral",
};

const PRIORITY_BADGE: Record<string, BadgeVariant> = {
  low: "success",
  medium: "warning",
  high: "solid",
};

export default function ContactManagement() {
  const [contacts, setContacts] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedContact, setSelectedContact] = useState<ContactMessage | null>(
    null
  );
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<
    ContactListResponse["pagination"] | null
  >(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [replyError, setReplyError] = useState("");
  const [replySent, setReplySent] = useState(false);

  const fetchContacts = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "10",
        ...(statusFilter !== "all" && { status: statusFilter }),
        ...(priorityFilter !== "all" && { priority: priorityFilter }),
      });

      const response = await fetch(`/api/contact?${params}`);

      if (!response.ok) {
        throw new Error("Failed to fetch contacts");
      }

      const data: ContactListResponse = await response.json();
      setContacts(data.data);
      setPagination(data.pagination);
    } catch (error) {
      console.error("Error fetching contacts:", error);
      setError("Failed to load contact messages");
    } finally {
      setLoading(false);
    }
  }, [currentPage, statusFilter, priorityFilter]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const handleStatusChange = async (contactId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/contact/${contactId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        throw new Error("Failed to update contact status");
      }

      // Update local state
      setContacts((prev) =>
        prev.map((contact) =>
          contact._id === contactId
            ? { ...contact, status: newStatus as ContactMessage["status"] }
            : contact
        )
      );

      if (selectedContact && selectedContact._id === contactId) {
        setSelectedContact((prev) =>
          prev
            ? { ...prev, status: newStatus as ContactMessage["status"] }
            : null
        );
      }
    } catch (error) {
      console.error("Error updating contact status:", error);
      alert("Failed to update contact status");
    }
  };

  const handlePriorityChange = async (
    contactId: string,
    newPriority: string
  ) => {
    try {
      const response = await fetch(`/api/contact/${contactId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ priority: newPriority }),
      });

      if (!response.ok) {
        throw new Error("Failed to update contact priority");
      }

      // Update local state
      setContacts((prev) =>
        prev.map((contact) =>
          contact._id === contactId
            ? {
                ...contact,
                priority: newPriority as ContactMessage["priority"],
              }
            : contact
        )
      );

      if (selectedContact && selectedContact._id === contactId) {
        setSelectedContact((prev) =>
          prev
            ? { ...prev, priority: newPriority as ContactMessage["priority"] }
            : null
        );
      }
    } catch (error) {
      console.error("Error updating contact priority:", error);
      alert("Failed to update contact priority");
    }
  };

  const handleSendReply = async () => {
    if (!selectedContact || !replyText.trim()) return;

    try {
      setSendingReply(true);
      setReplyError("");

      const response = await fetch(
        `/api/contact/${selectedContact._id}/reply`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: replyText.trim() }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to send reply");
      }

      const updatedContact = data.data as ContactMessage;
      setSelectedContact(updatedContact);
      setContacts((prev) =>
        prev.map((contact) =>
          contact._id === updatedContact._id ? updatedContact : contact
        )
      );
      setReplyText("");
      setReplySent(true);
      setTimeout(() => setReplySent(false), 3000);
    } catch (error) {
      setReplyError(
        error instanceof Error ? error.message : "Failed to send reply"
      );
    } finally {
      setSendingReply(false);
    }
  };

  const PriorityPill = ({ priority }: { priority: string }) => (
    <Badge variant={PRIORITY_BADGE[priority] ?? "neutral"}>
      {priority === "high" && <ArrowUp className="size-3" aria-hidden />}
      {priority.charAt(0).toUpperCase() + priority.slice(1)}
    </Badge>
  );

  const handleContactClick = async (contact: ContactMessage) => {
    setSelectedContact(contact);
    setReplyText("");
    setReplyError("");
    setReplySent(false);

    // Mark as read if it's new
    if (contact.status === "new") {
      await handleStatusChange(contact._id, "read");
    }
  };

  if (loading && contacts.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center">
        <StatusMessage kind="loading" title="Loading messages" />
      </div>
    );
  }

  const fieldLabel = "micro-cap text-muted-foreground";

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="border-b border-border pb-8">
        <p className="micro-cap text-muted-foreground">Admin / Inbox</p>
        <h1 className="mt-3 display-lg text-foreground">Contact Messages</h1>
        <p className="mt-3 caption text-muted-foreground">
          Manage and respond to contact form submissions
        </p>
      </header>

      {/* Filters */}
      <section aria-label="Filters" className="border border-border p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <label className={fieldLabel}>Status</label>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter((value as string) ?? "all")}
            >
              <SelectTrigger className="min-h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="read">Read</SelectItem>
                <SelectItem value="replied">Replied</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className={fieldLabel}>Priority</label>
            <Select
              value={priorityFilter}
              onValueChange={(value) => setPriorityFilter((value as string) ?? "all")}
            >
              <SelectTrigger className="min-h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priority</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-end">
            <Button
              variant="hairline"
              className="min-h-11 w-full button-cap"
              onClick={() => {
                setStatusFilter("all");
                setPriorityFilter("all");
                setCurrentPage(1);
              }}
            >
              Clear Filters
            </Button>
          </div>
        </div>
      </section>

      {/* Error Message */}
      {error && (
        <StatusMessage kind="error">
          <p>{error}</p>
          <button
            onClick={fetchContacts}
            className="mt-2 micro-cap underline underline-offset-4"
          >
            Try again
          </button>
        </StatusMessage>
      )}

      <div className="grid grid-cols-1 gap-px border border-border bg-border lg:grid-cols-2">
        {/* Contact List */}
        <section className="bg-background p-5">
          <div className="mb-4 flex items-baseline justify-between border-b border-border pb-4">
            <h2 className="display-sm text-foreground">Messages</h2>
            <span className="micro-cap text-muted-foreground">
              {pagination?.total || 0} total
            </span>
          </div>

          {contacts.length > 0 ? (
            <ul className="divide-y divide-border">
              {contacts.map((contact) => {
                const active = selectedContact?._id === contact._id;
                return (
                  <li key={contact._id}>
                    <button
                      type="button"
                      onClick={() => handleContactClick(contact)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "relative w-full py-4 pr-2 pl-4 text-left transition-colors hover:bg-surface",
                        active && "bg-surface-2"
                      )}
                    >
                      {active && (
                        <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-foreground" />
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {contact.name}
                        </p>
                        <Badge variant={STATUS_BADGE[contact.status] ?? "neutral"}>
                          {contact.status.charAt(0).toUpperCase() +
                            contact.status.slice(1)}
                        </Badge>
                        <PriorityPill priority={contact.priority} />
                      </div>
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        {contact.subject}
                      </p>
                      <p className="mt-1 micro-cap text-ink-mute">
                        {new Date(contact.createdAt).toLocaleDateString()} /{" "}
                        <span className="normal-case">{contact.email}</span>
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="py-12 text-center">
              <MessagesSquare className="mx-auto size-8 text-muted-foreground" aria-hidden />
              <h3 className="mt-3 display-sm text-foreground">No messages</h3>
              <p className="mt-1 caption text-muted-foreground">
                No contact messages match your current filters.
              </p>
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
              <Button
                variant="hairline"
                className="min-h-11 button-cap"
                onClick={() => setCurrentPage(currentPage - 1)}
                disabled={!pagination.hasPrevPage}
              >
                Previous
              </Button>
              <span className="micro-cap text-muted-foreground">
                Page {currentPage} / {pagination.totalPages}
              </span>
              <Button
                variant="hairline"
                className="min-h-11 button-cap"
                onClick={() => setCurrentPage(currentPage + 1)}
                disabled={!pagination.hasNextPage}
              >
                Next
              </Button>
            </div>
          )}
        </section>

        {/* Contact Detail */}
        <section className="bg-background p-5">
          {selectedContact ? (
            <>
              <div className="mb-4 flex items-center justify-between border-b border-border pb-4">
                <h2 className="display-sm text-foreground">Message Details</h2>
                <button
                  onClick={() => setSelectedContact(null)}
                  aria-label="Close message"
                  className="inline-flex size-9 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <h4 className={fieldLabel}>From</h4>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {selectedContact.name}
                  </p>
                  <p className="text-sm text-muted-foreground">{selectedContact.email}</p>
                  {selectedContact.phone && (
                    <p className="text-sm text-muted-foreground">{selectedContact.phone}</p>
                  )}
                  {selectedContact.company && (
                    <p className="text-sm text-muted-foreground">{selectedContact.company}</p>
                  )}
                </div>

                <div>
                  <h4 className={fieldLabel}>Subject</h4>
                  <p className="mt-1 text-sm text-foreground">{selectedContact.subject}</p>
                </div>

                <div>
                  <h4 className={fieldLabel}>Message</h4>
                  <div className="mt-1 text-sm whitespace-pre-wrap text-muted-foreground">
                    {selectedContact.message}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h4 className={fieldLabel}>Status</h4>
                    <Select
                      value={selectedContact.status}
                      onValueChange={(value) =>
                        handleStatusChange(
                          selectedContact._id,
                          (value as string) ?? selectedContact.status
                        )
                      }
                    >
                      <SelectTrigger className="min-h-11 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="new">New</SelectItem>
                        <SelectItem value="read">Read</SelectItem>
                        <SelectItem value="replied">Replied</SelectItem>
                        <SelectItem value="archived">Archived</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <h4 className={fieldLabel}>Priority</h4>
                    <Select
                      value={selectedContact.priority}
                      onValueChange={(value) =>
                        handlePriorityChange(
                          selectedContact._id,
                          (value as string) ?? selectedContact.priority
                        )
                      }
                    >
                      <SelectTrigger className="min-h-11 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 micro-cap text-muted-foreground">
                  <dt>Received</dt>
                  <dd className="text-foreground">
                    {new Date(selectedContact.createdAt).toLocaleString()}
                  </dd>
                  <dt>Source</dt>
                  <dd className="text-foreground">{selectedContact.source}</dd>
                </dl>

                {selectedContact.replies && selectedContact.replies.length > 0 && (
                  <div className="space-y-3 border-t border-border pt-6">
                    <h4 className={fieldLabel}>Reply History</h4>
                    {selectedContact.replies.map((reply, i) => (
                      <div key={i} className="border-l-2 border-foreground bg-surface p-3">
                        <p className="text-sm whitespace-pre-wrap text-foreground">
                          {reply.message}
                        </p>
                        <p className="mt-2 micro-cap text-ink-mute">
                          {new Date(reply.sentAt).toLocaleString()}
                          {reply.sentBy && <span className="normal-case"> / {reply.sentBy}</span>}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3 border-t border-border pt-6">
                  <label htmlFor="contact-reply" className={fieldLabel}>
                    Send Reply
                  </label>
                  <Textarea
                    id="contact-reply"
                    rows={5}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Write your reply to ${selectedContact.name}...`}
                  />
                  {replyError && <StatusMessage kind="error">{replyError}</StatusMessage>}
                  {replySent && (
                    <StatusMessage kind="success">
                      Reply sent to {selectedContact.email}.
                    </StatusMessage>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Button
                      variant="cta"
                      size="cta"
                      render={
                        <a
                          href={`mailto:${selectedContact.email}?subject=Re: ${selectedContact.subject}`}
                        />
                      }
                    >
                      Open in Email Client
                    </Button>
                    <Button
                      variant="solid"
                      size="cta"
                      onClick={handleSendReply}
                      disabled={sendingReply || !replyText.trim()}
                    >
                      {sendingReply && <Loader2 className="animate-spin" aria-hidden />}
                      {sendingReply ? "Sending..." : "Send Reply"}
                    </Button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center">
              <MessagesSquare className="mx-auto size-8 text-muted-foreground" aria-hidden />
              <h3 className="mt-3 display-sm text-foreground">Select a message</h3>
              <p className="mt-1 caption text-muted-foreground">
                Choose a contact message from the list to view details.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
