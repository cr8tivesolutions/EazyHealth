import { useGetAdminStats, getGetAdminStatsQueryKey, useGetAdminUsers, getGetAdminUsersQueryKey, useGetAdminReports, getGetAdminReportsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, FileText, MapPin, Pill, Activity } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, Cell } from "recharts";
import { format } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Admin() {
  const { data: stats, isLoading: isLoadingStats } = useGetAdminStats({
    query: { queryKey: getGetAdminStatsQueryKey() }
  });
  
  const { data: users, isLoading: isLoadingUsers } = useGetAdminUsers({
    query: { queryKey: getGetAdminUsersQueryKey() }
  });
  
  const { data: reports, isLoading: isLoadingReports } = useGetAdminReports({
    query: { queryKey: getGetAdminReportsQueryKey() }
  });

  const chartColors = ['#2ECC71', '#F6AD55', '#1A7340', '#718096', '#1A202C', '#3182ce'];

  return (
    <div className="container mx-auto p-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
          <Activity className="w-8 h-8 text-primary" /> Admin Dashboard
        </h1>
        <p className="text-muted-foreground mt-1">Platform metrics and user management.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {isLoadingStats ? (
          Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)
        ) : stats ? (
          <>
            <Card>
              <CardContent className="p-6 flex items-center gap-4">
                <div className="bg-primary/10 p-4 rounded-full text-primary"><Users className="w-6 h-6" /></div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                  <h3 className="text-2xl font-bold text-foreground">{stats.totalUsers}</h3>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 flex items-center gap-4">
                <div className="bg-blue-100 p-4 rounded-full text-blue-600"><FileText className="w-6 h-6" /></div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Reports Analyzed</p>
                  <h3 className="text-2xl font-bold text-foreground">{stats.totalReports}</h3>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 flex items-center gap-4">
                <div className="bg-accent/20 p-4 rounded-full text-accent-foreground"><MapPin className="w-6 h-6" /></div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Pharmacies</p>
                  <h3 className="text-2xl font-bold text-foreground">{stats.totalPharmacies}</h3>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 flex items-center gap-4">
                <div className="bg-purple-100 p-4 rounded-full text-purple-600"><Pill className="w-6 h-6" /></div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Active Reminders</p>
                  <h3 className="text-2xl font-bold text-foreground">{stats.totalReminders}</h3>
                </div>
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        {/* Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Reports by Type</CardTitle>
            <CardDescription>Distribution of medical report types uploaded</CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            {isLoadingStats ? (
              <Skeleton className="w-full h-full" />
            ) : stats?.reportsByType && stats.reportsByType.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.reportsByType.map(item => ({
                  name: item.type.replace("_", " ").toUpperCase(),
                  count: item.count
                }))} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#718096' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#718096' }} tickLine={false} axisLine={false} />
                  <RechartsTooltip 
                    cursor={{ fill: '#f1f5f9' }}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {stats.reportsByType.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">No data available</div>
            )}
          </CardContent>
        </Card>

        {/* Recent Users */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Users</CardTitle>
            <CardDescription>Latest registrations</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingUsers ? (
              <div className="space-y-4">
                {[1,2,3,4].map(i => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : users ? (
              <div className="space-y-4">
                {users.slice(0, 5).map(user => (
                  <div key={user.id} className="flex justify-between items-center border-b border-border pb-3 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium text-sm text-foreground">{user.name}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </div>
                    <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                      {format(new Date(user.createdAt), "MMM d")}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Reports Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Reports Platform-Wide</CardTitle>
          <CardDescription>Latest medical documents processed by EazyHealth</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingReports ? (
            <Skeleton className="h-64 w-full" />
          ) : reports && reports.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Risk Level</TableHead>
                    <TableHead>User ID</TableHead>
                    <TableHead className="text-right">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reports.slice(0, 10).map((report) => (
                    <TableRow key={report.id}>
                      <TableCell className="font-medium">{report.title}</TableCell>
                      <TableCell className="uppercase text-xs tracking-wider">{report.reportType.replace("_", " ")}</TableCell>
                      <TableCell>
                        {report.analysisResult ? (
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            report.analysisResult.riskLevel === 'high' ? 'bg-destructive/10 text-destructive' :
                            report.analysisResult.riskLevel === 'moderate' ? 'bg-accent/20 text-accent-foreground' :
                            'bg-primary/10 text-primary'
                          }`}>
                            {report.analysisResult.riskLevel}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">Pending</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">#{report.userId}</TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {format(new Date(report.createdAt), "MMM d, yyyy")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
             <div className="text-center py-8 text-muted-foreground">No reports found on the platform.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
