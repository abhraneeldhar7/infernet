import { cn } from "cn"

export default function DashboardScreenTitle({ title, description, className }: { title?: string, description?: string, className?: string }) {
    return (<div className={cn("w-full space-y-1", className)}>
        {title &&
            <h2 className="text-xl">{title}</h2>
        }
        {description &&
            <p className="text-base text-muted-foreground md:max-w-150 leading-relaxed">{description}</p>
        }
    </div>)
}