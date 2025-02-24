import { Outlet } from "react-router-dom";
import KaraokeNavbar from "../nav/KaraokeNavbar";

export default function KaraokeHome() {

    return <div>
        <Outlet />
        <KaraokeNavbar />
    </div>
}