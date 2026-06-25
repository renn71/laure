import * as React from "react";
import { cn } from "@/lib/utils";

export interface ContentPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  description?: string;
}

/**
 * Panel similar a Card sin header.
 * En móvil: sin padding ni bordes para que el contenido use todo el ancho.
 * En desktop (md+): mismo diseño que Card (rounded, border, bg, padding).
 */
const ContentPanel = React.forwardRef<HTMLDivElement, ContentPanelProps>(
  ({ className, children, title, description, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "md:rounded-lg md:border md:bg-card md:text-card-foreground md:p-6",
        className
      )}
      {...props}
    >
      {(title || description) && (
        <div className="mb-4 space-y-1">
          {title && <h3 className="text-lg font-semibold">{title}</h3>}
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
      )}
      {children}
    </div>
  )
);
ContentPanel.displayName = "ContentPanel";

export { ContentPanel };
