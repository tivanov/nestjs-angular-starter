import { Component, inject, OnInit, signal } from '@angular/core';

import { BaseComponent } from '../../../../../../common-ui/base/base.component';
import { MatCardModule } from '@angular/material/card';
import {
  ApexChart,
  ApexNonAxisChartSeries,
  ApexTitleSubtitle,
  NgApexchartsModule,
} from 'ng-apexcharts';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DashboardService } from '../../../../../../common-ui/services/dashboard.service';

export type ChartOptions = {
  series: ApexNonAxisChartSeries;
  labels: string[];
  chart: ApexChart;
  title: ApexTitleSubtitle;
};

@Component({
  selector: 'app-login-records-by-device-widget',
  imports: [MatCardModule, NgApexchartsModule],
  templateUrl: './login-records-by-device-widget.component.html',
  styleUrl: './login-records-by-device-widget.component.scss',
})
export class LoginRecordsByDeviceWidgetComponent
  extends BaseComponent
  implements OnInit
{
  /** A signal, so the view re-renders when the response arrives, however change detection is triggered. */
  public readonly chartOptions = signal<Partial<ChartOptions> | null>(null);

  private readonly dashboardService = inject(DashboardService);

  private readonly snackBar = inject(MatSnackBar);

  ngOnInit() {
    this.load();
  }

  load() {
    this.dataLoaded.set(false);
    this.dashboardService.getLoginRecordsByDevice().subscribe({
      next: (data) => {
        this.chartOptions.set({
          chart: {
            id: 'devices-chart',
            type: 'donut',
            foreColor: 'white',
          },
          title: {
            text: 'Logins This Week',
          },
          series: data.map((item) => item.count),
          labels: data.map((item) => item.label || 'Unknown'),
        });

        this.dataLoaded.set(true);
      },
      error: (e) => {
        console.error(e);
        this.dataLoaded.set(true);
        this.snackBar.open(this.extractErrorMessage(e), 'Dismiss', {
          duration: 3000,
        });
      },
    });
  }
}
