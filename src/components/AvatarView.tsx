"use client";
import { useState } from "react";
import type { AvatarData } from "@/lib/avatar";

function Photo({ url, letter }: { url: string; letter: string }) {
  const [bad, setBad] = useState(false);
  if (bad)
    return (
      <span className="flex h-full w-full items-center justify-center font-extrabold text-[#365314]">
        {letter}
      </span>
    );
  return (
    <img
      src={url}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setBad(true)}
      className="h-full w-full object-cover"
    />
  );
}

export default function AvatarView({ a }: { a: AvatarData }) {
  if (a.kind === "photo")
    return <Photo key={a.url} url={a.url} letter={a.letter} />;
  if (a.kind === "emoji")
    return (
      <span className="flex h-full w-full items-center justify-center text-[1.4em] leading-none">
        {a.emoji}
      </span>
    );
  return (
    <span className="flex h-full w-full items-center justify-center font-extrabold text-[#365314]">
      {a.letter}
    </span>
  );
}
