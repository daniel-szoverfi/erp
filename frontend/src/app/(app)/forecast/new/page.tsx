import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ForecastForm } from "@/components/forecast-form"

export default function NewForecastPage() {
  return (
    <div className="space-y-8 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">New Forecast</h1>
        <p className="text-sm text-gray-500 mt-1">Configure and run a model on your dataset</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-gray-900">Forecast Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <ForecastForm />
        </CardContent>
      </Card>
    </div>
  )
}
