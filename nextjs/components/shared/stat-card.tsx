export default function StatCard() {
    return (<div className="border rounded-xs bg-muted/50 p-3.5 flex md:flex-row flex-col gap-3 justify-between">
        <div>
            <p className="text-3xl font-bold text-foreground/60 leading-[1em]">20M</p>
        </div>
        <div className="h-full flex items-end pb-[5px]">
            <p className="text-foreground/70 text-sm leading-[1em]">tokens used</p>
        </div>
    </div>)
}