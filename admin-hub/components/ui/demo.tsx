"use client";

import * as React from "react";
import { HoverLinkPreview } from "@/components/ui/hover-link-preview";

const Demo: React.FC = () => (
  <div className="flex flex-col gap-12 items-center text-center">
    <div className="p-10 flex gap-1 font-medium text-xl">
      Hey, have you tried
      <HoverLinkPreview
        href="https://21st/dev/magic"
        previewImage="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80"
        imageAlt="Example preview"
      >
        Magic MCP?
      </HoverLinkPreview>
      It&apos;s amazing!
    </div>

    <p className="text-sm text-slate-400">(Try hovering link)</p>
  </div>
);

export { Demo };
