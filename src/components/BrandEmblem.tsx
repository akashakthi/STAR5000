export function BrandEmblem({ size = 26 }: { size?: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-lg btn-primary-machined shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 2.5L14.8 9.2L21.5 12L14.8 14.8L12 21.5L9.2 14.8L2.5 12L9.2 9.2L12 2.5Z"
          fill="currentColor"
        />
        <circle cx="12" cy="12" r="2.2" fill="#1D4ED8" />
      </svg>
    </div>
  );
}
