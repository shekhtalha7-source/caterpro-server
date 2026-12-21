
import type { ObjectId } from "mongodb";

// Booking Status
export type BookingStatus =
  | "pending"
  | "confirmed"
  | "rejected"
  | "preparation"
  | "in_progress"
  | "completed";

// Event Location
export interface IEventLocation {
  address: string;
  city: string;
  additionalDetails?: string;
}

// Booking Interface
export interface IBooking {
  _id?: ObjectId;

  // Booking Participants
  customerId: string;
  managerId: string;

  // Selected Package
  packageId: ObjectId;
  packageName: string;

  // Price Information
  pricePerPerson: number;
  guestCount: number;
  totalAmount: number;

  // Event Information
  eventDate: Date;
  eventLocation: IEventLocation;
  specialRequirements?: string;

  // Booking Progress
  status: BookingStatus;

  createdAt: Date;
  updatedAt: Date;
}
