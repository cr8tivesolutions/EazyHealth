import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { format } from "date-fns";
import { 
  useGetReminders, getGetRemindersQueryKey, 
  useCreateReminder, 
  useUpdateReminder, 
  useDeleteReminder,
  CreateReminderBodyFrequency
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Pill, Clock, Plus, Trash2, CalendarIcon } from "lucide-react";

const reminderSchema = z.object({
  medicationName: z.string().min(2, "Medication name is required"),
  dosage: z.string().min(1, "Dosage is required"),
  frequency: z.nativeEnum(CreateReminderBodyFrequency),
  reminderTime: z.string().min(1, "Time is required"),
  startDate: z.string().min(1, "Start date is required"),
});

type ReminderFormValues = z.infer<typeof reminderSchema>;

export default function Reminders() {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: reminders, isLoading } = useGetReminders({
    query: { queryKey: getGetRemindersQueryKey() }
  });
  
  const createMutation = useCreateReminder();
  const updateMutation = useUpdateReminder();
  const deleteMutation = useDeleteReminder();

  const { register, handleSubmit, setValue, reset, formState: { errors } } = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderSchema),
    defaultValues: {
      medicationName: "",
      dosage: "",
      frequency: "once_daily" as CreateReminderBodyFrequency,
      reminderTime: "08:00",
      startDate: new Date().toISOString().split('T')[0],
    },
  });

  const onSubmit = (data: ReminderFormValues) => {
    createMutation.mutate({ data }, {
      onSuccess: () => {
        toast({ title: "Reminder created successfully" });
        setIsAddOpen(false);
        reset();
        queryClient.invalidateQueries({ queryKey: getGetRemindersQueryKey() });
      },
      onError: () => {
        toast({ title: "Failed to create reminder", variant: "destructive" });
      }
    });
  };

  const handleToggleActive = (id: number, isActive: boolean) => {
    updateMutation.mutate({ id, data: { isActive } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetRemindersQueryKey() });
      }
    });
  };

  const handleDelete = (id: number) => {
    deleteMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Reminder deleted" });
        queryClient.invalidateQueries({ queryKey: getGetRemindersQueryKey() });
      }
    });
  };

  return (
    <div className="container mx-auto p-4 py-8 max-w-4xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Medication Reminders</h1>
          <p className="text-muted-foreground mt-1">Save a medication schedule. Automatic dose alerts are not available; use a separate alarm.</p>
        </div>
        
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-reminder">
              <Plus className="w-4 h-4 mr-2" /> Add Reminder
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add Medication Reminder</DialogTitle>
              <DialogDescription>Set up a schedule for your medication.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="medicationName">Medication Name</Label>
                <Input id="medicationName" placeholder="e.g. Paracetamol" {...register("medicationName")} />
                {errors.medicationName && <p className="text-xs text-destructive">{errors.medicationName.message}</p>}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dosage">Dosage</Label>
                  <Input id="dosage" placeholder="e.g. 500mg, 1 tablet" {...register("dosage")} />
                  {errors.dosage && <p className="text-xs text-destructive">{errors.dosage.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reminderTime">Time</Label>
                  <Input id="reminderTime" type="time" {...register("reminderTime")} />
                  {errors.reminderTime && <p className="text-xs text-destructive">{errors.reminderTime.message}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="frequency">Frequency</Label>
                <Select onValueChange={(val) => setValue("frequency", val as CreateReminderBodyFrequency)} defaultValue="once_daily">
                  <SelectTrigger id="frequency">
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="once_daily">Once Daily</SelectItem>
                    <SelectItem value="twice_daily">Twice Daily</SelectItem>
                    <SelectItem value="three_times_daily">Three Times Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="as_needed">As Needed</SelectItem>
                  </SelectContent>
                </Select>
                {errors.frequency && <p className="text-xs text-destructive">{errors.frequency.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date</Label>
                <Input id="startDate" type="date" {...register("startDate")} />
                {errors.startDate && <p className="text-xs text-destructive">{errors.startDate.message}</p>}
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setIsAddOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Saving..." : "Save Reminder"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      ) : reminders && reminders.length > 0 ? (
        <div className="space-y-4">
          {reminders.map(reminder => (
            <Card key={reminder.id} className={`transition-all ${!reminder.isActive ? 'opacity-60 bg-muted/30' : 'hover:shadow-md'}`}>
              <CardContent className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                <div className="flex items-start gap-4">
                  <div className={`p-3 rounded-full ${reminder.isActive ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    <Pill className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-foreground flex items-center gap-2">
                      {reminder.medicationName}
                      {!reminder.isActive && <span className="text-xs font-normal bg-muted px-2 py-0.5 rounded-full">Inactive</span>}
                    </h3>
                    <p className="text-muted-foreground text-sm font-medium mb-2">
                      {reminder.dosage} • {reminder.frequency.replace(/_/g, " ")}
                    </p>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {reminder.reminderTime}</span>
                      <span className="flex items-center gap-1"><CalendarIcon className="w-3.5 h-3.5" /> Starts {format(new Date(reminder.startDate), "MMM d")}</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end sm:justify-start pt-4 sm:pt-0 border-t sm:border-0 border-border mt-2 sm:mt-0">
                  <div className="flex items-center gap-2 mr-2">
                    <Label htmlFor={`toggle-${reminder.id}`} className="text-xs cursor-pointer">
                      {reminder.isActive ? "Active" : "Paused"}
                    </Label>
                    <Switch 
                      id={`toggle-${reminder.id}`} 
                      checked={reminder.isActive}
                      onCheckedChange={(checked) => handleToggleActive(reminder.id, checked)}
                      data-testid={`switch-reminder-${reminder.id}`}
                    />
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    aria-label={`Delete reminder for ${reminder.medicationName}`}
                    onClick={() => handleDelete(reminder.id)}
                    data-testid={`button-delete-reminder-${reminder.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-xl border border-border">
          <Pill className="w-16 h-16 mx-auto text-muted mb-4" />
          <h2 className="text-xl font-semibold mb-2">No active reminders</h2>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Save your medication schedule here. This app does not currently send dose notifications.
          </p>
          <Button onClick={() => setIsAddOpen(true)}>Create a Reminder</Button>
        </div>
      )}
    </div>
  );
}
