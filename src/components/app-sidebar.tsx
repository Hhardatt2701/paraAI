import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar"
import { prisma } from "@/lib/prisma"
import { HistoryType } from "@/types/HistoryType"
import { authOptions } from "@/app/api/auth/[...nextauth]/options"
import { getServerSession } from "next-auth"
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import fontRal from "@/app/font"
import Link from "next/link"
import { Settings } from "lucide-react"
import CorePromptForm from "./CorePromptForm"

export async function AppSidebar() {
    const session = await getServerSession(authOptions)

    if (!session?.user?.email) return null

    const user = await prisma.user.findUnique({
        where: {
            email: session.user.email,
        },
    })

    if (!user) return <div>User not found</div>

    const interactions: HistoryType[] = await prisma.interaction.findMany({
        where: {
            userId: user.id,
        },
        orderBy: {
            createdAt: "desc",
        },
    })

    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    const yesterdayStart = new Date(todayStart)
    yesterdayStart.setDate(todayStart.getDate() - 1)

    const sevenDaysAgo = new Date(todayStart)
    sevenDaysAgo.setDate(todayStart.getDate() - 7)

    const thirtyDaysAgo = new Date(todayStart)
    thirtyDaysAgo.setDate(todayStart.getDate() - 30)

    const groupedInteractions: Record<string, HistoryType[]> =
        interactions.reduce((acc, interaction) => {
            const interactionDate = new Date(interaction.createdAt)

            let key: string

            if (interactionDate >= todayStart) {
                key = "Today"
            } else if (interactionDate >= yesterdayStart) {
                key = "Yesterday"
            } else if (interactionDate >= sevenDaysAgo) {
                key = "Previous 7 Days"
            } else if (interactionDate >= thirtyDaysAgo) {
                key = "Previous 30 Days"
            } else {
                key = interactionDate.getFullYear().toString()
            }

            if (!acc[key]) acc[key] = []
            acc[key].push(interaction)

            return acc
        }, {} as Record<string, HistoryType[]>)

    return (
        <Sidebar>
            <SidebarContent>
                <SidebarGroup className="overflow-y-auto">
                    <SidebarGroupLabel>
                        <div className="flex items-center gap-3 mt-4">
                            <Avatar className="w-6 h-6">
                                <AvatarImage src="/p8.png" alt="profile" />
                                <AvatarFallback>AI</AvatarFallback>
                            </Avatar>
                            <Link
                                href="/"
                                className="text-lg text-white max-sm:text-black max-sm:dark:text-white"
                            >
                                para.AI
                            </Link>
                        </div>
                    </SidebarGroupLabel>

                    <SidebarGroupContent className="mt-10">
                        <SidebarMenu>
                            {Object.entries(groupedInteractions).map(
                                ([period, items]) => (
                                    <div key={period}>
                                        <div className="text-sm text-gray-400 px-2 py-1">
                                            {period}
                                        </div>

                                        {items.map((item) => (
                                            <Link
                                                href={`/i/${item.id}`}
                                                key={item.id}
                                            >
                                                <SidebarMenuItem className="hover:bg-gray-100/10 px-2 py-2.5 rounded-xl">
                                                    <SidebarMenuButton>
                                                        <TooltipProvider>
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <span className="text-start line-clamp-1 w-full">
                                                                        <span className={`${fontRal}`}>
                                                                            {item.userPrompt}
                                                                        </span>
                                                                    </span>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    <p>
                                                                        {item.userPrompt}
                                                                    </p>
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </TooltipProvider>
                                                    </SidebarMenuButton>
                                                </SidebarMenuItem>
                                            </Link>
                                        ))}
                                    </div>
                                )
                            )}

                            {interactions.length === 0 && (
                                <div className="text-center text-sm text-gray-400 py-4">
                                    No interactions yet!
                                </div>
                            )}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>

                <SidebarFooter className="absolute bottom-0 w-full px-2">
                    <Popover>
                        <PopoverTrigger asChild>
                            <div className="flex gap-1 text-xs items-center p-3 border border-white/20 rounded-lg hover:bg-gray-200/10 cursor-pointer">
                                <Settings className="w-4 h-4" />
                                <span>Core Prompt</span>
                            </div>
                        </PopoverTrigger>
                        <PopoverContent className="space-y-3 bg-[#30353a] border-none z-50">
                            <CorePromptForm />
                        </PopoverContent>
                    </Popover>
                </SidebarFooter>
            </SidebarContent>
        </Sidebar>
    )
}