"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PrintButton() {
  return (
    <Button onClick={() => window.print()} className="gap-2">
      <Printer size={15} /> Print
    </Button>
  );
}
