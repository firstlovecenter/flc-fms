import { config } from "dotenv";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

// Same precedence as Next.js: .env.local wins over .env.
config({ path: [".env.local", ".env"], quiet: true });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const SEED_SUPER_ADMIN_PASSWORD = process.env.SEED_SUPER_ADMIN_PASSWORD ?? (() => { throw new Error('SEED_SUPER_ADMIN_PASSWORD env var required') })()
const SEED_FM_PASSWORD = process.env.SEED_FM_PASSWORD ?? (() => { throw new Error('SEED_FM_PASSWORD env var required') })()
const SEED_VICAR_PASSWORD = process.env.SEED_VICAR_PASSWORD ?? (() => { throw new Error('SEED_VICAR_PASSWORD env var required') })()

async function main() {
  console.log("🌱 Seeding database...");

  // Super Admin
  const superAdmin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      email: "admin@example.com",
      passwordHash: await bcrypt.hash(SEED_SUPER_ADMIN_PASSWORD, 12),
      name: "Super Administrator",
      role: "SUPER_ADMIN",
    },
  });
  console.log("✅ Super Admin:", superAdmin.email);

  // Facility Manager
  const fm = await prisma.user.upsert({
    where: { email: "fm@firstlovecenter.com" },
    update: {},
    create: {
      email: "fm@firstlovecenter.com",
      passwordHash: await bcrypt.hash(SEED_FM_PASSWORD, 12),
      name: "Gold Opoku",
      role: "FACILITY_MANAGER",
    },
  });

  // Vicar
  const vicar = await prisma.user.upsert({
    where: { email: "vicar@firstlovecenter.com" },
    update: {},
    create: {
      email: "vicar@firstlovecenter.com",
      passwordHash: await bcrypt.hash(SEED_VICAR_PASSWORD, 12),
      name: "Bicknell Aidoo",
      role: "VICAR",
      permissions: {
        canCreateBookings: true,
        canCancelBookings: false,
        canViewFinancials: false,
        canSubmitExpenses: true,
        canCreateMaintenance: true,
        canManageFacilities: false,
        canViewPatrons: true,
        canCreateEvents: false,
      },
    },
  });

  console.log("✅ Staff:", fm.name, "|", vicar.name);

  // Facilities
  const auditorium = await prisma.facility.upsert({
    where: { id: "nathaniel-cathedral-seed" },
    update: {},
    create: {
      id: "nathaniel-cathedral-seed",
      name: "Nathaniel Cathedral",
      description: "5000-seat main worship auditorium with state-of-the-art sound and lighting",
      capacity: 5000,
      amenities: ["AC", "Sound System", "LED Screens", "Stage Lighting"],
      availableDays: [0, 1, 2, 3, 4, 5, 6],
    },
  });

  const confHall = await prisma.facility.upsert({
    where: { id: "tl-osborne-chapel-seed" },
    update: {},
    create: {
      id: "tl-osborne-chapel-seed",
      name: "T.L. Osborne Chapel",
      description: "250-seat chapel room perfect for weddings and services, with elegant decor and intimate atmosphere",
      capacity: 250,
      amenities: ["AC", "Screens", "Instruments", "Microphone"],
      availableDays: [1, 2, 3, 4, 5],
    },
  });

  const fellowship1 = await prisma.facility.upsert({
    where: { id: "benson-idahosa-seed" },
    update: {},
    create: {
      id: "benson-idahosa-seed",
      name: "Benson Idahosa Chapel",
      description: "Multi-purpose fellowship space with kitchen facilities",
      capacity: 500,
      amenities: ["AC", "Kitchen", "Tables", "Chairs"],
      availableDays: [0, 1, 2, 3, 4, 5, 6],
    },
  });

  const fellowship2 = await prisma.facility.upsert({
    where: { id: "fellowship-hall-seed-1" },
    update: {},
    create: {
      id: "fellowship-hall-seed-1",
      name: "Fellowship Hall 1",
      description: "Multi-purpose fellowship space with kitchen facilities",
      capacity: 500,
      amenities: ["AC", "Kitchen", "Tables", "Chairs"],
      availableDays: [0, 1, 2, 3, 4, 5, 6],
    },
  });

  const fellowship3 = await prisma.facility.upsert({
    where: { id: "fellowship-hall-seed-2" },
    update: {},
    create: {
      id: "fellowship-hall-seed-2",
      name: "Fellowship Hall 2",
      description: "Multi-purpose fellowship space with kitchen facilities",
      capacity: 500,
      amenities: ["AC", "Kitchen", "Tables", "Chairs"],
      availableDays: [0, 1, 2, 3, 4, 5, 6],
    },
  });

  const fellowship4 = await prisma.facility.upsert({
    where: { id: "fellowship-hall-seed-3" },
    update: {},
    create: {
      id: "fellowship-hall-seed-3",
      name: "Fellowship Hall 3",
      description: "Multi-purpose fellowship space with kitchen facilities",
      capacity: 500,
      amenities: ["AC", "Kitchen", "Tables", "Chairs"],
      availableDays: [0, 1, 2, 3, 4, 5, 6],
    },
  });

  const fellowship5 = await prisma.facility.upsert({
    where: { id: "fellowship-hall-seed-4" },
    update: {},
    create: {
      id: "fellowship-hall-seed-4",
      name: "Fellowship Hall 4",
      description: "Multi-purpose fellowship space with kitchen facilities",
      capacity: 500,
      amenities: ["AC", "Kitchen", "Tables", "Chairs"],
      availableDays: [0, 1, 2, 3, 4, 5, 6],
    },
  });

  const fellowship6 = await prisma.facility.upsert({
    where: { id: "fellowship-hall-seed-5" },
    update: {},
    create: {
      id: "fellowship-hall-seed-5",
      name: "Fellowship Hall 5",
      description: "Multi-purpose fellowship space with kitchen facilities",
      capacity: 500,
      amenities: ["AC", "Kitchen", "Tables", "Chairs"],
      availableDays: [0, 1, 2, 3, 4, 5, 6],
    },
  });

  const fellowship7 = await prisma.facility.upsert({
    where: { id: "fellowship-hall-seed-6" },
    update: {},
    create: {
      id: "fellowship-hall-seed-6",
      name: "Fellowship Hall 6",
      description: "Multi-purpose fellowship space with kitchen facilities",
      capacity: 500,
      amenities: ["AC", "Kitchen", "Tables", "Chairs"],
      availableDays: [0, 1, 2, 3, 4, 5, 6],
    },
  });

  console.log("✅ Facilities seeded");

  // Booking categories offered on the booking forms
  const categories = [
    "CHURCH_SERVICE", "WEDDING", "FUNERAL", "MEETING", "CONFERENCE",
    "WORKSHOP", "BIRTHDAY_PARTY", "CONCERT", "REHEARSAL", "OTHER",
  ];
  for (const [sortOrder, slug] of categories.entries()) {
    const name = slug
      .split("_")
      .map((word) => word[0] + word.slice(1).toLowerCase())
      .join(" ");
    await prisma.bookingCategory.upsert({
      where: { slug },
      update: {},
      create: { slug, name, sortOrder },
    });
  }
  console.log("✅ Booking categories seeded");

  // Facility Pricing (Category-based)
  // Every time slot belongs to a facility + category price, so facilities with
  // general-purpose slots need an OTHER row.
  const pricingData = [
    { facilityId: auditorium.id, category: "OTHER", price: 400, description: "Standard rate" },
    { facilityId: confHall.id, category: "OTHER", price: 100, description: "Standard rate" },
    { facilityId: fellowship1.id, category: "OTHER", price: 120, description: "Standard rate" },

    // Main Auditorium - Premium pricing for events
    { facilityId: auditorium.id, category: "CHURCH_SERVICE", price: 500, freeDays: [0], description: "Free on Sundays for church services" },
    { facilityId: auditorium.id, category: "WEDDING", price: 800, description: "Premium wedding package" },
    { facilityId: auditorium.id, category: "CONCERT", price: 1000, description: "Concert/performance rate" },
    { facilityId: auditorium.id, category: "CONFERENCE", price: 600, description: "Corporate conference" },
    
    // Conference Hall - Business focus
    { facilityId: confHall.id, category: "MEETING", price: 150, description: "Standard meeting rate" },
    { facilityId: confHall.id, category: "WORKSHOP", price: 200, description: "Workshop/training" },
    { facilityId: confHall.id, category: "CONFERENCE", price: 250, description: "Full conference" },
    
    // Fellowship Hall - Community events
    { facilityId: fellowship1.id, category: "CHURCH_SERVICE", price: 150, freeDays: [0, 3], description: "Free on Sundays and Wednesdays for church activities" },
    { facilityId: fellowship1.id, category: "BIRTHDAY_PARTY", price: 180, description: "Party package" },
    { facilityId: fellowship1.id, category: "MEETING", price: 120, description: "Community meetings" },
    { facilityId: fellowship1.id, category: "REHEARSAL", price: 100, description: "Rehearsal space" },
  ];

  for (const pricing of pricingData) {
    await prisma.facilityPricing.upsert({
      where: {
        facilityId_category: {
          facilityId: pricing.facilityId,
          category: pricing.category as any,
        },
      },
      update: {},
      create: pricing as any,
    });
  }

  console.log("✅ Facility pricing seeded");

  // Facility Time Slots with Pricing Configuration
  const timeSlotsData: any[] = [
    // Main Auditorium - Strict slots for Sundays (services, FREE), flexible on other days
    { facilityId: auditorium.id, category: "CHURCH_SERVICE", dayOfWeek: 0, startTime: "08:00", endTime: "11:00", label: "First Service", isFlexible: false, isFree: true, pricePerHourOverride: null },
    { facilityId: auditorium.id, category: "CHURCH_SERVICE", dayOfWeek: 0, startTime: "11:30", endTime: "14:30", label: "Second Service", isFlexible: false, isFree: true, pricePerHourOverride: null },
    // Weekday daytime - standard rate
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 1, startTime: "08:00", endTime: "17:00", label: "Weekday Daytime", isFlexible: true, isFree: false, pricePerHourOverride: 400 },
    // Weekday evening - premium rate
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 1, startTime: "17:00", endTime: "22:00", label: "Evening Premium", isFlexible: true, isFree: false, pricePerHourOverride: 600 },
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 2, startTime: "08:00", endTime: "17:00", label: "Weekday Daytime", isFlexible: true, isFree: false, pricePerHourOverride: 400 },
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 2, startTime: "17:00", endTime: "22:00", label: "Evening Premium", isFlexible: true, isFree: false, pricePerHourOverride: 600 },
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 3, startTime: "08:00", endTime: "17:00", label: "Weekday Daytime", isFlexible: true, isFree: false, pricePerHourOverride: 400 },
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 3, startTime: "17:00", endTime: "22:00", label: "Evening Premium", isFlexible: true, isFree: false, pricePerHourOverride: 600 },
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 4, startTime: "08:00", endTime: "17:00", label: "Weekday Daytime", isFlexible: true, isFree: false, pricePerHourOverride: 400 },
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 4, startTime: "17:00", endTime: "22:00", label: "Evening Premium", isFlexible: true, isFree: false, pricePerHourOverride: 600 },
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 5, startTime: "08:00", endTime: "17:00", label: "Friday Daytime", isFlexible: true, isFree: false, pricePerHourOverride: 400 },
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 5, startTime: "17:00", endTime: "22:00", label: "Friday Evening (Premium)", isFlexible: true, isFree: false, pricePerHourOverride: 700 },
    { facilityId: auditorium.id, category: "OTHER", dayOfWeek: 6, startTime: "10:00", endTime: "22:00", label: "Saturday (Premium Weekend)", isFlexible: true, isFree: false, pricePerHourOverride: 800 },

    // Conference Hall - Business hours, weekday midday special rate
    { facilityId: confHall.id, category: "OTHER", dayOfWeek: 1, startTime: "08:00", endTime: "18:00", label: "Business Hours", isFlexible: true, isFree: false, pricePerHourOverride: 100 },
    { facilityId: confHall.id, category: "OTHER", dayOfWeek: 2, startTime: "08:00", endTime: "18:00", label: "Business Hours", isFlexible: true, isFree: false, pricePerHourOverride: 100 },
    { facilityId: confHall.id, category: "OTHER", dayOfWeek: 3, startTime: "08:00", endTime: "18:00", label: "Business Hours", isFlexible: true, isFree: false, pricePerHourOverride: 100 },
    { facilityId: confHall.id, category: "OTHER", dayOfWeek: 4, startTime: "08:00", endTime: "18:00", label: "Business Hours", isFlexible: true, isFree: false, pricePerHourOverride: 100 },
    { facilityId: confHall.id, category: "OTHER", dayOfWeek: 5, startTime: "08:00", endTime: "18:00", label: "Business Hours", isFlexible: true, isFree: false, pricePerHourOverride: 100 },

    // Fellowship Hall - FREE Sunday services, flexible other days with tiered pricing
    { facilityId: fellowship1.id, category: "CHURCH_SERVICE", dayOfWeek: 0, startTime: "14:00", endTime: "17:00", label: "Sunday Fellowship", isFlexible: false, isFree: true, pricePerHourOverride: null },
    { facilityId: fellowship1.id, category: "CHURCH_SERVICE", dayOfWeek: 0, startTime: "18:00", endTime: "21:00", label: "Evening Service", isFlexible: false, isFree: true, pricePerHourOverride: null },
    // Weekday off-peak - reduced rate for community use
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 1, startTime: "09:00", endTime: "16:00", label: "Weekday Off-Peak", isFlexible: true, isFree: false, pricePerHourOverride: 120 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 1, startTime: "16:00", endTime: "22:00", label: "Weekday Evening", isFlexible: true, isFree: false, pricePerHourOverride: 180 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 2, startTime: "09:00", endTime: "16:00", label: "Weekday Off-Peak", isFlexible: true, isFree: false, pricePerHourOverride: 120 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 2, startTime: "16:00", endTime: "22:00", label: "Weekday Evening", isFlexible: true, isFree: false, pricePerHourOverride: 180 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 3, startTime: "09:00", endTime: "16:00", label: "Weekday Off-Peak", isFlexible: true, isFree: false, pricePerHourOverride: 120 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 3, startTime: "16:00", endTime: "22:00", label: "Weekday Evening", isFlexible: true, isFree: false, pricePerHourOverride: 180 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 4, startTime: "09:00", endTime: "16:00", label: "Weekday Off-Peak", isFlexible: true, isFree: false, pricePerHourOverride: 120 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 4, startTime: "16:00", endTime: "22:00", label: "Weekday Evening", isFlexible: true, isFree: false, pricePerHourOverride: 180 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 5, startTime: "09:00", endTime: "16:00", label: "Friday Off-Peak", isFlexible: true, isFree: false, pricePerHourOverride: 120 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 5, startTime: "16:00", endTime: "22:00", label: "Friday Evening (Premium)", isFlexible: true, isFree: false, pricePerHourOverride: 220 },
    { facilityId: fellowship1.id, category: "OTHER", dayOfWeek: 6, startTime: "09:00", endTime: "22:00", label: "Saturday (Weekend)", isFlexible: true, isFree: false, pricePerHourOverride: 250 },
  ];

  // Slots have no natural unique key, so only fill facilities that have none:
  // re-running the seed must not duplicate them or undo edits.
  const facilitiesWithSlots = await prisma.facilityTimeSlot.findMany({
    distinct: ["facilityId"],
    select: { facilityId: true },
  });
  const alreadySeeded = new Set(facilitiesWithSlots.map((slot) => slot.facilityId));
  await prisma.facilityTimeSlot.createMany({
    data: timeSlotsData.filter((slot) => !alreadySeeded.has(slot.facilityId)),
  });

  console.log("✅ Facility time slots seeded");

  // ─── Duty log templates ─────────────────────────────────────────────────────
  const morningTemplate = await prisma.dutyTemplate.upsert({
    where: { id: "duty-template-morning" },
    update: {},
    create: {
      id: "duty-template-morning",
      name: "Morning Opening Duties",
      type: "TIMED_LOG",
      sortOrder: 1,
    },
  });

  const sundayTemplate = await prisma.dutyTemplate.upsert({
    where: { id: "duty-template-sunday" },
    update: {},
    create: {
      id: "duty-template-sunday",
      name: "Sunday Man on Duty",
      type: "END_OF_SHIFT",
      sortOrder: 2,
    },
  });

  const cleaningTemplate = await prisma.dutyTemplate.upsert({
    where: { id: "duty-template-cleaning" },
    update: {},
    create: {
      id: "duty-template-cleaning",
      name: "Facilities & Cleaning Checklist",
      type: "CHECKLIST",
      sortOrder: 3,
    },
  });

  await prisma.dutyTemplateItem.deleteMany({
    where: {
      templateId: {
        in: [morningTemplate.id, sundayTemplate.id, cleaningTemplate.id],
      },
    },
  });

  await prisma.dutyTemplateItem.createMany({
    data: [
      // Morning Opening Duties
      { templateId: morningTemplate.id, sortOrder: 1, timeType: "SPECIFIC", scheduledTime: "06:00", description: "Open main gate" },
      { templateId: morningTemplate.id, sortOrder: 2, timeType: "SPECIFIC", scheduledTime: "06:00", description: "Open mood-changing gate" },
      { templateId: morningTemplate.id, sortOrder: 3, timeType: "SPECIFIC", scheduledTime: "06:00", description: "Open auditorium" },
      { templateId: morningTemplate.id, sortOrder: 4, timeType: "SPECIFIC", scheduledTime: "07:00", description: "Check and record ECG levels" },
      { templateId: morningTemplate.id, sortOrder: 5, timeType: "SPECIFIC", scheduledTime: "07:00", description: "Check water levels" },
      { templateId: morningTemplate.id, sortOrder: 6, timeType: "SPECIFIC", scheduledTime: "07:00", description: "Inspect washroom cleanliness" },
      { templateId: morningTemplate.id, sortOrder: 7, timeType: "SPECIFIC", scheduledTime: "07:00", description: "Ensure water is flowing in washrooms" },
      { templateId: morningTemplate.id, sortOrder: 8, timeType: "SPECIFIC", scheduledTime: "07:00", description: "Check tissue, hand towel, and soap availability" },
      // Sunday Man on Duty
      { templateId: sundayTemplate.id, sortOrder: 1, timeType: "SPECIFIC", scheduledTime: "23:00", description: "Begin compound cleaning" },
      { templateId: sundayTemplate.id, sortOrder: 2, timeType: "END_OF_DAY", scheduledTime: null, description: "Check all doors are locked" },
      { templateId: sundayTemplate.id, sortOrder: 3, timeType: "CONTINUOUS", scheduledTime: null, description: "Attend to emergencies" },
      { templateId: sundayTemplate.id, sortOrder: 4, timeType: "END_OF_DAY", scheduledTime: null, description: "Sign out" },
      // Facilities & Cleaning Checklist
      { templateId: cleaningTemplate.id, sortOrder: 1, timeType: "SPECIFIC", scheduledTime: null, description: "Sweep Revival Street" },
      { templateId: cleaningTemplate.id, sortOrder: 2, timeType: "SPECIFIC", scheduledTime: null, description: "Sweep Rock Gardens" },
      { templateId: cleaningTemplate.id, sortOrder: 3, timeType: "SPECIFIC", scheduledTime: null, description: "Sweep Engedi Chapel" },
      { templateId: cleaningTemplate.id, sortOrder: 4, timeType: "SPECIFIC", scheduledTime: null, description: "Remove bins from Rock Gardens, Revival Street, and Engedi" },
      { templateId: cleaningTemplate.id, sortOrder: 5, timeType: "SPECIFIC", scheduledTime: null, description: "Buy fuel for generator" },
    ],
  });

  console.log("✅ Duty log templates seeded");
  console.log("\n🎉 Seed complete!\n");
  console.log("Login credentials:");
  console.log("  Super Admin:       admin@example.com                / (see SEED_SUPER_ADMIN_PASSWORD)");
  console.log("  Facility Manager:  fm@firstlovecenter.com           / (see SEED_FM_PASSWORD)");
  console.log("  Vicar:             vicar@firstlovecenter.com        / (see SEED_VICAR_PASSWORD)");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
