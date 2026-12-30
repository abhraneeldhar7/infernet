import { Spinner } from "@/components/ui/spinner";

type StatCardProps = {
    value: string;
    label: string;
    loading?: boolean;
};

export default function StatCard({ value, label, loading = false }: StatCardProps) {
    return (<div className="rounded-md bg-muted dark:bg-muted/50 p-3.5 flex md:flex-row flex-col gap-3 justify-between relative">
        {loading && <Spinner size={15} className="absolute top-2 right-2" />}
        <div>
            <p className="text-3xl font-bold text-muted-foreground leading-[1em]">{value}</p>
        </div>
        <div className="h-full flex items-end">
            <p className="text-muted-foreground text-sm leading-none font-semibold">{label}</p>
        </div>
    </div>)
}
