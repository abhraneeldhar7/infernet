import { Spinner } from "@/components/ui/spinner";

type StatCardProps = {
    value: string;
    label: string;
    loading?: boolean;
};

export default function StatLineText({ value, label, loading = false }: StatCardProps) {
    return (<div className="flex justify-between items-center gap-4">
        <div className="flex items-center gap-2">
            {loading && <Spinner size={15} />}
            <p className="text-sm text-muted-foreground">{label}</p>
        </div>
        <div className="border-y border-dashed flex-1"/>
        <p className="text-sm font-semibold">{value}</p>
    </div>)
}
