import { CURRENT_TIME, type Room } from "@/data/rooms";
import { formatTime, parseTimeToAnchor } from "@/lib/datetime";
import { getRoomBookings } from "@/lib/roomBookings";

export type AvailabilityResult =
  | { status: "available"; message: string }
  | { status: "unavailable"; message: string }
  | { status: "invalid"; message: string };

const MAX_MINUTES = 120;
const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Two intervals [aStart, aEnd) and [bStart, bEnd) overlap when each starts
 * before the other ends. Touching endpoints (aEnd === bStart) do NOT overlap.
 */
function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function minutesBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / 60000;
}

export function checkAvailability(
  room: Room | null,
  startTime: string,
  endTime: string,
): AvailabilityResult {
  if (!room) {
    return { status: "unavailable", message: "Please select a room first." };
  }

  if (!startTime || !endTime) {
    return { status: "unavailable", message: "Please enter both a start and end time." };
  }

  if (!HH_MM.test(startTime) || !HH_MM.test(endTime)) {
    return { status: "invalid", message: "Please enter times in HH:MM format, for example 09:30." };
  }

  const start = parseTimeToAnchor(startTime);
  const end = parseTimeToAnchor(endTime);

  // Rule: duration must be greater than 0 (start before end).
  if (start.getTime() >= end.getTime()) {
    return { status: "unavailable", message: "Duration must be greater than 0." };
  }

  // Rule: start must be in the future.
  if (start.getTime() <= CURRENT_TIME.getTime()) {
    return {
      status: "unavailable",
      message: "Start time must be in the future.",
    };
  }

    // Rule: no booking longer than 120 minutes.
  const duration = minutesBetween(start, end);
  if (duration > MAX_MINUTES) {
    return {
      status: "unavailable",
      // Same message as before, plus a hint what to do next.
      // Тот же текст, что был, плюс подсказка, что делать дальше.
      message: `Bookings cannot be longer than ${MAX_MINUTES} minutes. Your request is ${Math.round(duration)} minutes. Please shorten it to ${MAX_MINUTES} minutes or less.`,
    };
  }

  // Rule: a blocked room is always unavailable.
  if (room.status === "blocked") {
    return {
      status: "unavailable",
      message: `${room.name} is currently blocked and cannot be booked.`,
    };
  }

  // Rule: reject overlapping bookings (touching intervals are allowed).
  const roomBookings = getRoomBookings(room.id);

  const conflict = roomBookings.find((b) =>
    intervalsOverlap(start, end, new Date(b.start), new Date(b.end)),
  );

  if (conflict) {
    return {
      status: "unavailable",
      message: `${room.name} is booked from ${formatTime(new Date(conflict.start))} to ${formatTime(new Date(conflict.end))} (${conflict.bookedBy}).`,
    };
  }

  return {
    status: "available",
    message: `${room.name} is available from ${formatTime(start)} to ${formatTime(end)} (${Math.round(duration)} min). You can book it now.`,
  };
}
