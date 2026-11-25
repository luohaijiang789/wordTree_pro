"use client";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
export default function ErrorPage() {
  return (
    <Alert variant="destructive">
      <AlertCircle aria-hidden="true" />
      <AlertTitle>暂时无法加载内容</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-4">
        <p>服务暂时不可用，请稍后重试。</p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          重新加载
        </Button>
      </AlertDescription>
    </Alert>
  );
}
