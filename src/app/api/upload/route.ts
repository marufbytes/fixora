import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { getSessionUser } from "@/lib/rbac";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, and WEBP images are allowed" },
        { status: 400 },
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5MB or smaller" },
        { status: 400 },
      );
    }

    const missingEnvVars = [
      ["CLOUDINARY_CLOUD_NAME", process.env.CLOUDINARY_CLOUD_NAME],
      ["CLOUDINARY_API_KEY", process.env.CLOUDINARY_API_KEY],
      ["CLOUDINARY_API_SECRET", process.env.CLOUDINARY_API_SECRET],
    ]
      .filter(([, value]) => !value?.trim())
      .map(([name]) => name);

    if (missingEnvVars.length > 0) {
      return NextResponse.json(
        {
          error: `Image storage is not configured. Missing environment variable(s): ${missingEnvVars.join(", ")}`,
        },
        { status: 500 },
      );
    }

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });

    const buffer = Buffer.from(await file.arrayBuffer());

    const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: "fixora", resource_type: "image" }, (error, uploaded) => {
          if (error || !uploaded) {
            // Cloudinary errors are plain objects with a message, so wrap them in a real Error.
            reject(new Error(error?.message ?? "Cloudinary upload failed"));
            return;
          }
          resolve(uploaded);
        })
        .end(buffer);
    });

    return NextResponse.json(
      {
        url: result.secure_url,
        fileName: file.name,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: "Failed to upload image",
        details: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
