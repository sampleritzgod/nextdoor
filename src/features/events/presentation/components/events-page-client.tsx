"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Clock, List, MapPin, Plus, Users } from "lucide-react";

import { formatEventDate, useEvents } from "@/features/events/application/hooks/use-events";
import { useHasCommunity } from "@/features/communities/application/hooks/use-has-community";
import { CommunityEmptyState } from "@/features/communities/presentation/components/community-empty-state";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { AppPanelCard } from "@/shared/components/layout/app-panel-card";
import { CreateEventSheet } from "@/shared/components/molecules";
import { SkeletonGrid } from "@/shared/components/molecules/skeleton-patterns";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { ContentLoading, toast } from "@/shared/components/organisms";
import { getMutationErrorMessage } from "@/shared/lib/supabase/ensure-community-context";
import { cn } from "@/shared/lib/utils";

const categories = ["All", "Festival", "Meeting", "Sports", "Community"];

function toDateInputValue(year: number, month: number, day: number) {
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function buildCalendarDays(events: { startsAt: string }[], year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const eventDays = new Set(
    events
      .filter((event) => {
        const date = new Date(event.startsAt);
        return date.getFullYear() === year && date.getMonth() === month;
      })
      .map((event) => new Date(event.startsAt).getDate()),
  );

  const cells: Array<{ day: number | null; hasEvent: boolean }> = [];
  for (let i = 0; i < firstDay; i += 1) cells.push({ day: null, hasEvent: false });
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ day, hasEvent: eventDays.has(day) });
  }
  return {
    cells,
    monthLabel: new Date(year, month, 1).toLocaleString("en-US", { month: "long", year: "numeric" }),
  };
}

export function EventsPageClient() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const now = new Date();
  const [calendarYear] = useState(now.getFullYear());
  const [calendarMonth] = useState(now.getMonth());
  const { hasCommunity, isLoading: communityLoading } = useHasCommunity();
  const { events, isLoading, rsvp, createEvent } = useEvents();

  const filteredEvents = events.filter(
    (evt) => activeFilter === "All" || evt.category === activeFilter,
  );

  const calendar = useMemo(
    () => buildCalendarDays(filteredEvents, calendarYear, calendarMonth),
    [filteredEvents, calendarYear, calendarMonth],
  );

  const selectedDate =
    selectedDay !== null ? toDateInputValue(calendarYear, calendarMonth, selectedDay) : undefined;

  const sidebarEvents =
    selectedDay === null
      ? filteredEvents
      : filteredEvents.filter((evt) => {
          const date = new Date(evt.startsAt);
          return (
            date.getFullYear() === calendarYear &&
            date.getMonth() === calendarMonth &&
            date.getDate() === selectedDay
          );
        });

  function openCreateSheet(day?: number) {
    if (day) setSelectedDay(day);
    setSheetOpen(true);
  }

  if (communityLoading) {
    return (
      <AppPageLayout>
        <ContentLoading variant="list" count={3} />
      </AppPageLayout>
    );
  }

  if (!hasCommunity) {
    return (
      <AppPageLayout>
        <CommunityEmptyState description="Join or create one to see neighborhood events." />
      </AppPageLayout>
    );
  }

  return (
    <AppPageLayout>
      <div className="space-y-6">
        <AppPageHeader
          title="Community Events"
          description="Discover, organize, and RSVP to local gatherings in your community"
          actions={
            <>
              <div className="flex rounded-xl border border-border bg-card p-1">
                <Button
                  size="sm"
                  variant={viewMode === "calendar" ? "default" : "ghost"}
                  className="h-9 rounded-lg px-3 text-xs font-semibold"
                  onClick={() => setViewMode("calendar")}
                >
                  <CalendarDays className="mr-1.5 size-4" />
                  Calendar
                </Button>
                <Button
                  size="sm"
                  variant={viewMode === "list" ? "default" : "ghost"}
                  className="h-9 rounded-lg px-3 text-xs font-semibold"
                  onClick={() => setViewMode("list")}
                >
                  <List className="mr-1.5 size-4" />
                  List
                </Button>
              </div>
              <Button className="h-10 gap-1.5 rounded-xl px-4 font-semibold" onClick={() => openCreateSheet(selectedDay ?? undefined)}>
                <Plus className="size-4" />
                Create Event
              </Button>
            </>
          }
        />

        <CreateEventSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          isSubmitting={createEvent.isPending}
          defaultCategory={activeFilter}
          defaultDate={selectedDate}
          onSubmit={(values) => {
            createEvent.mutate(values, {
              onSuccess: () => {
                setSheetOpen(false);
                toast.success("Event created");
              },
              onError: (error) => {
                toast.error("Could not create event", {
                  description: getMutationErrorMessage(error),
                });
              },
            });
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-elevation-1">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Category Filter</span>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <Button
                key={cat}
                variant={activeFilter === cat ? "default" : "outline"}
                onClick={() => setActiveFilter(cat)}
                size="sm"
                className="h-8 rounded-lg border-border text-xs font-semibold"
              >
                {cat}
              </Button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <SkeletonGrid count={6} />
        ) : viewMode === "calendar" ? (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
            <AppPanelCard title={calendar.monthLabel} className="p-6">
              <div className="mb-3 grid grid-cols-7 gap-2 text-center text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <div key={day}>{day}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-2">
                {calendar.cells.map((cell, index) => (
                  <button
                    key={`${cell.day ?? "empty"}-${index}`}
                    type="button"
                    disabled={!cell.day}
                    onClick={() => cell.day && setSelectedDay(cell.day)}
                    onDoubleClick={() => cell.day && openCreateSheet(cell.day)}
                    className={cn(
                      "flex h-16 flex-col items-center justify-center rounded-xl border text-sm font-semibold transition-colors",
                      cell.day
                        ? selectedDay === cell.day
                          ? "border-primary bg-primary/10 text-primary ring-2 ring-primary/30"
                          : cell.hasEvent
                            ? "border-primary/30 bg-muted text-primary hover:bg-primary/5"
                            : "border-border bg-muted text-foreground hover:bg-primary/5"
                        : "cursor-default border-transparent bg-transparent",
                    )}
                  >
                    {cell.day}
                    {cell.hasEvent ? <span className="mt-1 size-1.5 rounded-full bg-primary" /> : null}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Click a day to view events. Double-click a day (or use Create Event) to schedule on that date.
              </p>
            </AppPanelCard>

            <div className="space-y-4">
              {selectedDay !== null ? (
                <p className="text-sm font-semibold text-foreground">
                  Events on {new Date(calendarYear, calendarMonth, selectedDay).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                </p>
              ) : null}
              {sidebarEvents.length === 0 ? (
                <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                  {selectedDay !== null
                    ? "No events on this day. Double-click the date or use Create Event to add one."
                    : "No upcoming events in this category."}
                </p>
              ) : null}
              {sidebarEvents.map((evt) => {
                const date = formatEventDate(evt.startsAt);
                const joined = evt.viewerRsvpStatus === "going";
                return (
                  <Card key={evt.id} className="rounded-xl border border-border bg-card shadow-sm">
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Badge variant="outline" className="mb-2 rounded-md border-border text-[10px] font-bold uppercase">
                            {evt.category}
                          </Badge>
                          <h3 className="text-base font-bold text-foreground">{evt.title}</h3>
                        </div>
                        <div className="rounded-xl border border-primary/30 bg-muted px-3 py-2 text-center text-primary">
                          <div className="text-[10px] font-bold uppercase">{date.month}</div>
                          <div className="text-xl font-extrabold leading-none">{date.day}</div>
                        </div>
                      </div>
                      <p className="line-clamp-2 text-sm text-muted-foreground">{evt.description}</p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                          <Users className="size-3.5" />
                          {evt.attendeeCount} going
                        </div>
                        <Button
                          size="sm"
                          variant={joined ? "outline" : "default"}
                          onClick={() => rsvp.mutate({ eventId: evt.id, joined: !joined })}
                          className="h-8 rounded-lg px-4 text-xs font-semibold"
                        >
                          {joined ? "Going" : "RSVP"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-xl border border-border bg-card py-16 text-center text-sm text-muted-foreground">
            No upcoming events in this category.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredEvents.map((evt) => {
              const date = formatEventDate(evt.startsAt);
              const joined = evt.viewerRsvpStatus === "going";
              return (
                <Card key={evt.id} className="rounded-xl border border-border bg-card shadow-elevation-1">
                  <CardContent className="flex h-full flex-col justify-between space-y-4 p-6">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <Badge variant="outline" className="rounded-md border-border text-[10px] font-bold uppercase">
                          {evt.category}
                        </Badge>
                        <div className="rounded-xl border border-primary/30 bg-muted px-3 py-2 text-center text-primary">
                          <div className="text-[10px] font-bold uppercase">{date.month}</div>
                          <div className="text-xl font-extrabold leading-none">{date.day}</div>
                        </div>
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-foreground">{evt.title}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Organized by <strong className="text-foreground">{evt.organizerName}</strong>
                        </p>
                      </div>
                      <p className="line-clamp-3 text-sm text-muted-foreground">{evt.description}</p>
                    </div>
                    <div className="space-y-3 border-t border-border pt-4">
                      <div className="space-y-1.5 text-sm font-medium text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Clock className="size-4" />
                          {date.time}
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="size-4" />
                          {evt.location ?? "Community venue"}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
                          <Users className="size-4" />
                          {evt.attendeeCount} Going
                        </div>
                        <Button
                          size="sm"
                          variant={joined ? "outline" : "default"}
                          onClick={() => rsvp.mutate({ eventId: evt.id, joined: !joined })}
                          className="h-9 rounded-lg px-4 text-xs font-semibold"
                        >
                          {joined ? "Going" : "RSVP"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppPageLayout>
  );
}
