"use client";

import React from "react";
import { handleOcImageError } from "@/lib/ocImage";

export function OcImage(props: React.ImgHTMLAttributes<HTMLImageElement>) {
  return <img {...props} onError={handleOcImageError} />;
}
