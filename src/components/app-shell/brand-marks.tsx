import Image from "next/image";

const products = {
  "/notes": "/brand/prompt-notebook.webp",
  "/bento": "/brand/inspiration-bento.webp",
} as const;

/** The adjacent link or heading names the product; don't announce it twice. */
export function ProductMark({ href }: { href: keyof typeof products }) {
  return <Image className="product-mark" src={products[href]} width={224} height={224} alt="" unoptimized />;
}

export function StudioMark({ compact = false }: { compact?: boolean }) {
  return compact
    ? <Image className="studio-symbol" src="/brand/imagent-symbol.svg" width={32} height={32} alt="" unoptimized />
    : <Image className="studio-lockup" src="/brand/imagent-studio.svg" width={1030} height={530} alt="Imagent Studio" unoptimized />;
}
