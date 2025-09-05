'use client';

import dynamic from "next/dynamic";

const NebulaDemo = dynamic(() => import("./NebulaDemo.jsx"), {ssr: false});

export default function Page() {
  return <NebulaDemo />
}