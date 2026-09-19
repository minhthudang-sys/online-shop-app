import { cn } from "@/lib/utils";

// Square outlined box. The border follows the text colour, so the same box
// works on cream and on inverted-ink halves.
export function Box({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("border border-current", className)} {...props} />;
}
