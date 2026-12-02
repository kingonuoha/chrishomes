import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { HeaderActions } from "./HeaderActions";
import { HeaderNav } from "./HeaderNav";
import { MobileDrawer } from "./MobileDrawer";
import { SiteLogo } from "./SiteLogo";

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
      <div className="container-page flex h-16 items-center gap-2">
        <SiteLogo />
        <HeaderNav className="ml-3 hidden xl:flex" />

        <div className="ml-auto flex items-center gap-1 md:gap-1.5">
          <HeaderActions />
          <div className="ml-1 hidden md:block">
            <Link href="/post-property" className={buttonStyles({ size: "sm" })}>
              Post Property
            </Link>
          </div>
          <MobileDrawer />
        </div>
      </div>
    </header>
  );
}
