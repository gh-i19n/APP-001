interface HeadingProperties {
  title: string;
  description: string;
}

export const Heading: React.FC<HeadingProperties> = ({
  title,
  description,
}) => {
  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-foreground-muted">{description}</p>
    </div>
  );
};
