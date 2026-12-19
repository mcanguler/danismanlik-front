"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { RequireAuth } from "@/components/require-auth";
import { CourseWatch } from "@/components/education/course-watch";

function WatchFallback() {
  return (
    <div className="w-full flex-1 px-4 py-6">
      <div className="flex justify-center py-16">
        <LoaderCircle
          aria-label="Yükleniyor"
          className="size-6 animate-spin text-muted-foreground"
          role="status"
        />
      </div>
    </div>
  );
}

export default function CourseWatchPage() {
  const params = useParams();
  const id = Array.isArray(params?.course) ? params.course[0] : params?.course;

  return (
    <RequireAuth>
      {/* CourseWatch seçili dersi ?lesson= ile okur (useSearchParams). */}
      <Suspense fallback={<WatchFallback />}>
        <CourseWatch courseId={id} />
      </Suspense>
    </RequireAuth>
  );
}
