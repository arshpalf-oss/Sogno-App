"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

export function FaqAccordion({
  faqs,
}: {
  faqs: Array<{ id: string; question: string; answer: string }>;
}) {
  const [openId, setOpenId] = React.useState<string | null>(faqs[0]?.id ?? null);

  return (
    <div className="divide-y divide-[#E4D8C7] rounded-2xl border border-[#E4D8C7] bg-[#FFFDF9] shadow-warm overflow-hidden">
      {faqs.map((faq) => {
        const open = openId === faq.id;
        return (
          <div key={faq.id}>
            <button
              type="button"
              onClick={() => setOpenId(open ? null : faq.id)}
              aria-expanded={open}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[#FAF6F0]/70 transition-colors cursor-pointer"
            >
              <span className="font-semibold text-sm sm:text-base text-[#2A1A12]">
                {faq.question}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#805B22] transition-transform ${
                  open ? "rotate-180" : ""
                }`}
              />
            </button>
            {open && (
              <div className="px-5 pb-5 text-sm leading-relaxed text-[#5C4437]">
                {faq.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
