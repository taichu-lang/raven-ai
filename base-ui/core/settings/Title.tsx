export function Title({ title, subTitle }: { title: string; subTitle: string }) {
  return (
    <div className="mb-8 flex flex-col">
      <h1 className="text-2xl font-medium">{title}</h1>
      <p className="text-muted-foreground text-sm">{subTitle}</p>
    </div>
  );
}
