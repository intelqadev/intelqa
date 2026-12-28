"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { takeNext } from "@/lib/next-url";
import { AdminSignIn, Door, NoAccess } from "@/components/admin/door";

/** K1 admin sign-in; K2 when the account is a student's. */
export default function AdminSignInPage() {
  const { status, me } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "signedIn" && me && me.role !== "student" && me.passwordSet !== false) router.replace(takeNext("/admin"));
  }, [status, me, router]);

  if (status === "signedIn" && me?.role === "student") return <NoAccess />;
  return (
    <Door>
      <AdminSignIn />
    </Door>
  );
}
