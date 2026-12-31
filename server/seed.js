import { pathToFileURL } from "node:url";
import { hashPassword } from "./security.js";

export async function seed(db) {
  const passwordHash = await hashPassword("CareDemo2026!");
  const hospital = await db.hospital.upsert({
    where: { name: "Harbour Wellness Hospital" },
    update: {},
    create: {
      name: "Harbour Wellness Hospital",
      city: "Kolkata",
      address: "12 Lake Avenue, Kolkata",
      emergency: "For emergencies, contact your local emergency service.",
      facilities: "24-hour emergency, imaging, pharmacy, outpatient care",
    },
  });
  for (const name of [
    "General medicine",
    "Cardiology",
    "Dental care",
    "Mental health",
  ]) {
    await db.department.upsert({
      where: { hospitalId_name: { hospitalId: hospital.id, name } },
      update: {},
      create: { hospitalId: hospital.id, name },
    });
  }
  for (const label of ["A-101", "A-102", "B-201"])
    await db.bed.upsert({
      where: { hospitalId_label: { hospitalId: hospital.id, label } },
      update: {},
      create: {
        hospitalId: hospital.id,
        label,
        ward: label[0] === "A" ? "General" : "Recovery",
      },
    });
  const people = [
    ["Aarav Mehta", "patient", "PATIENT", null],
    ["Dr. Maya Sen", "maya", "DOCTOR", "Cardiology"],
    ["Dr. Arjun Rao", "arjun", "DOCTOR", "General medicine"],
    ["Dr. Nisha Das", "nisha", "DENTIST", "Dental care"],
    ["Dr. Priya Bose", "priya", "THERAPIST", "Mental health"],
    ["Kiran Shah", "pharmacist", "PHARMACIST", null],
    ["Riya Roy", "lab", "LAB_TECH", null],
    ["Neel Das", "reception", "RECEPTIONIST", null],
    ["Demo Administrator", "admin", "ADMIN", null],
  ];
  const users = [];
  for (const [name, mail, role, specialty] of people) {
    users.push(
      await db.user.upsert({
        where: { email: mail + "@healthcare.test" },
        update: {},
        create: {
          name,
          email: mail + "@healthcare.test",
          passwordHash,
          role,
          specialty,
          hospitalId: hospital.id,
          bio: specialty
            ? "Providing patient-centred " + specialty.toLowerCase() + " care."
            : null,
        },
      }),
    );
  }
  for (const provider of users.filter((x) =>
    ["DOCTOR", "DENTIST", "THERAPIST"].includes(x.role),
  )) {
    for (let day = 1; day <= 7; day++)
      for (const hour of [10, 14]) {
        const startsAt = new Date();
        startsAt.setUTCDate(startsAt.getUTCDate() + day);
        startsAt.setUTCHours(hour, 0, 0, 0);
        await db.slot.upsert({
          where: { providerId_startsAt: { providerId: provider.id, startsAt } },
          update: {},
          create: { providerId: provider.id, startsAt },
        });
      }
  }
  const products = [
    ["Digital thermometer", "Health devices", 79900, 24, false],
    ["First aid kit", "Care essentials", 49900, 35, false],
    ["Prescription item A (demo)", "Prescription review", 29900, 12, true],
  ];
  for (const [name, category, price, stock, requiresRx] of products)
    await db.product.upsert({
      where: { name },
      update: {},
      create: { name, category, price, stock, requiresRx },
    });
  for (const [name, price] of [
    ["Complete blood count", 49900],
    ["Health screening package", 149900],
    ["Blood glucose test", 34900],
  ])
    await db.labTest.upsert({
      where: { name },
      update: {},
      create: { name, price, home: true },
    });
  const articles = [
    [
      "Understanding high blood pressure",
      "Condition",
      "Learn how blood pressure is measured and why regular checks matter.",
      "High blood pressure often has no symptoms. A clinician can explain your readings and discuss approaches to care.",
      "https://medlineplus.gov/highbloodpressure.html",
    ],
    [
      "Type 2 diabetes",
      "Condition",
      "An introduction to blood glucose and long-term care.",
      "Type 2 diabetes affects how the body uses insulin. A care team can help with testing and a personalized management plan.",
      "https://medlineplus.gov/diabetestype2.html",
    ],
    [
      "Your guide to blood tests",
      "Medical test",
      "What to know before a blood test.",
      "Blood tests can help clinicians assess health and monitor conditions. Ask your care team about preparation and how to discuss results.",
      "https://medlineplus.gov/lab-tests/what-you-need-to-know-about-blood-testing/",
    ],
    [
      "A dental checkup explained",
      "Dental care",
      "What happens during a routine dental exam.",
      "A dental exam checks the health of your teeth and gums. Your dentist can discuss findings and next steps.",
      "https://www.medlineplus.gov/lab-tests/dental-exam/",
    ],
  ];
  for (const [title, category, summary, body, sourceUrl] of articles)
    await db.article.upsert({
      where: { title },
      update: {},
      create: { title, category, summary, body, sourceUrl },
    });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();
  try {
    await seed(db);
    console.log("Synthetic demo data seeded.");
  } finally {
    await db.$disconnect();
  }
}
