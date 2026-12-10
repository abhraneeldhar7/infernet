import { Button } from "../ui/button";

export default function ScreenTabs() {
    return (<div className="w-full flex items-center gap-1.5 py-1.5 px-2 md:px-3 border-b bg-background">
        <Button size="sm" variant="secondary">
            Overview
        </Button>
        <Button size="sm" variant="ghost">
            Pools
        </Button>
        <Button size="sm" variant="ghost">
            Usage
        </Button>
        <Button size="sm" variant="ghost">
            Logs
        </Button>
        <Button size="sm" variant="ghost">
            Settings
        </Button>

    </div>)
}