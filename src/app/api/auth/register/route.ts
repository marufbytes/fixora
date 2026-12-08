import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { isRole } from "@/lib/roles";
import { validatePassword } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const { name, email, password, role } = await req.json();

    const trimmedName = typeof name === "string" ? name.trim() : "";
    const trimmedEmail = typeof email === "string" ? email.trim() : "";
    const rawPassword = typeof password === "string" ? password : "";
    const selectedRole = role && isRole(role) ? role : "RESIDENT";

    if (!trimmedName || !trimmedEmail || !rawPassword) {
      return NextResponse.json(
        { error: "Name, email, and password are required" },
        { status: 400 },
      );
    }

    const pwCheck = validatePassword(rawPassword);
    if (!pwCheck.valid) {
      return NextResponse.json({ error: pwCheck.error }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: trimmedEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Email already exists" },
        { status: 400 },
      );
    }

    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    // Self-registration strictly creates unassigned accounts without any building/unit assignment.
    const user = await prisma.user.create({
      data: {
        name: trimmedName,
        email: trimmedEmail,
        password: hashedPassword,
        role: selectedRole,
        ownerId: null,
        unitId: null,
      },
    });

    return NextResponse.json(
      { message: "User registered successfully", userId: user.id },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}
