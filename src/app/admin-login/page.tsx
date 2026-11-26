import { Suspense } from "react";
import AccountForm from "@/components/AccountForm";

export default function AdminLoginPage() { return <Suspense fallback={null}><AccountForm admin /></Suspense>; }
