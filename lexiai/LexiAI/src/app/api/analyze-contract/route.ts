// src/app/api/analyze-contract/route.ts
// Note: Create this file if it doesn't exist, or replace the boilerplate in your predefined route.

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000/api/v1"; // Set this in .env

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    // Parse the form data
    const formData = await req.formData();
    const file = formData.get("file");
    const userRole = formData.get("user_role") as string || "Neutral Observer";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "PDF exceeds 10 MB" }, { status: 413 });
    }

    // Create new FormData to send to backend
    const backendFormData = new FormData();
    backendFormData.append("file", file);
    backendFormData.append("user_role", userRole);

    // Forward to backend
    const response = await fetch(`${BACKEND_URL}/contract-analysis/analyze`, {
      method: "POST",
      body: backendFormData,
    });

    if (!response.ok) {
      const errorData = await response.json();
      return NextResponse.json(
        { error: errorData.detail || "Backend error" },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in analyze-contract route:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
