import { auth } from "@/server/auth";
import { cloudOn } from "@/server/env";
import { say } from "@/server/http";

const handle = (req: Request) => (cloudOn() ? auth().handler(req) : say(404, "Accounts are not set up here."));
export { handle as GET, handle as POST };
